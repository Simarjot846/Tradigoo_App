package com.tradigoo.app.data.api

import android.content.Context
import com.google.gson.Gson
import com.tradigoo.app.BuildConfig
import com.tradigoo.app.data.local.SessionManager
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

object RetrofitClient {

    val DEFAULT_BASE_URL: String = BuildConfig.API_BASE_URL

    private var retrofit: Retrofit? = null
    private var currentBaseUrl = DEFAULT_BASE_URL
    private var applicationContext: Context? = null
    private val refreshLock = Any()
    @Volatile
    private var lastRefreshFailureMs: Long = 0L
    private const val REFRESH_COOLDOWN_MS = 10_000L
    private val gson = Gson()
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private val refreshHttpClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(20, TimeUnit.SECONDS)
            .writeTimeout(20, TimeUnit.SECONDS)
            .build()
    }

    fun init(context: Context) {
        applicationContext = context.applicationContext
    }

    val apiService: TradigooApiService
        get() = getApiService(applicationContext)

    /**
     * Resolves relative asset URLs (e.g. "/products/atta.jpg") against the configured API base URL
     * so Coil on Android can load every product and avatar image cleanly.
     */
    fun resolveUrl(rawUrl: String?): String? {
        val trimmed = rawUrl?.trim()?.takeIf { it.isNotBlank() } ?: return null
        if (trimmed.startsWith("http://", ignoreCase = true) ||
            trimmed.startsWith("https://", ignoreCase = true) ||
            trimmed.startsWith("content://", ignoreCase = true) ||
            trimmed.startsWith("file://", ignoreCase = true)
        ) {
            return trimmed
        }
        val base = if (currentBaseUrl.endsWith("/")) currentBaseUrl.dropLast(1) else currentBaseUrl
        return if (trimmed.startsWith("/")) "$base$trimmed" else "$base/$trimmed"
    }

    /**
     * Extracts a clean, human-readable error message from API error bodies.
     * Prevents raw HTML error pages (e.g., Next.js 404/502 pages) from leaking into Snackbars.
     */
    fun extractApiError(statusCode: Int, rawBody: String?, fallback: String): String {
        val cleanBody = rawBody?.trim().orEmpty()
        val looksLikeHtml = cleanBody.startsWith("<!DOCTYPE", ignoreCase = true) ||
            cleanBody.startsWith("<html", ignoreCase = true) ||
            cleanBody.contains("</html>", ignoreCase = true)

        if (!looksLikeHtml && cleanBody.isNotBlank()) {
            try {
                val map = gson.fromJson(cleanBody, Map::class.java)
                val parsed = (map?.get("error") as? String)?.trim()
                    ?: (map?.get("message") as? String)?.trim()
                if (!parsed.isNullOrBlank()) {
                    return parsed.replace("\"", "").take(200)
                }
            } catch (_: Exception) {
                if (cleanBody.length <= 180 && !cleanBody.startsWith("<")) {
                    return cleanBody.replace("\"", "")
                }
            }
        }

        return when (statusCode) {
            401 -> "Your session has expired. Please sign in again."
            403 -> "You don't have permission to perform this action."
            404 -> fallback
            409 -> "This request conflicts with an existing record. Please refresh and try again."
            502, 503, 504 -> "Tradigoo server is temporarily unavailable. Please retry in a moment."
            else -> fallback
        }
    }

    private fun isAuthBypassPath(encodedPath: String): Boolean {
        return encodedPath.contains("/api/auth/signin") ||
            encodedPath.contains("/api/auth/signup") ||
            encodedPath.contains("/api/auth/google") ||
            encodedPath.contains("/api/auth/forgot-password") ||
            encodedPath.contains("/api/auth/refresh") ||
            encodedPath.contains("/api/auth/signout")
    }

    private fun isJwtExpiredResponse(response: Response): Boolean {
        if (response.code == 401) return true
        if (response.code != 400 && response.code != 403 && response.code != 500) return false
        return try {
            val preview = response.peekBody(4096).string().lowercase()
            preview.contains("jwt expired") ||
                preview.contains("token is expired") ||
                preview.contains("pgrst301") ||
                preview.contains("invalid jwt")
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Returns true ONLY when the auth server definitively reports a permanently revoked,
     * missing, or invalid refresh token — never on transient 5xx, timeouts, or stale
     * cookie-only 401 ("No active session") responses.
     */
    internal fun isPermanentRefreshRevocation(statusCode: Int, rawBody: String?): Boolean {
        if (statusCode != 400 && statusCode != 401) return false
        val body = rawBody?.lowercase().orEmpty()
        if (body.isBlank()) return false
        return body.contains("invalid_grant") ||
            body.contains("refresh_token_not_found") ||
            body.contains("refresh_token_already_used") ||
            body.contains("invalid refresh token") ||
            body.contains("user_banned") ||
            body.contains("user_not_found")
    }

    private fun saveRefreshedTokens(
        sessionManager: SessionManager,
        accessToken: String,
        newRefreshToken: String?,
        fallbackRefreshToken: String,
        expiresAt: Long?,
        expiresIn: Long?
    ): String {
        val resolvedExpiresAt = expiresAt
            ?: expiresIn?.takeIf { it > 0L }?.let { (System.currentTimeMillis() / 1000L) + it }
        sessionManager.saveSessionTokens(
            accessToken = accessToken,
            refreshToken = newRefreshToken?.takeIf { it.isNotBlank() } ?: fallbackRefreshToken,
            expiresAtSec = resolvedExpiresAt
        )
        lastRefreshFailureMs = 0L
        return accessToken
    }

    private fun tryDirectSupabaseRefresh(
        sessionManager: SessionManager,
        refreshToken: String
    ): String? {
        val supabaseBase = BuildConfig.SUPABASE_URL.trimEnd('/')
        val anonKey = BuildConfig.SUPABASE_ANON_KEY.trim()
        if (supabaseBase.isBlank() || anonKey.isBlank()) return null

        val supabaseRefreshUrl = "$supabaseBase/auth/v1/token?grant_type=refresh_token"
        val payloadJson = gson.toJson(RefreshTokenRequest(refreshToken = refreshToken))
        val request = Request.Builder()
            .url(supabaseRefreshUrl)
            .post(payloadJson.toRequestBody(jsonMediaType))
            .header("Accept", "application/json")
            .header("Content-Type", "application/json")
            .header("apikey", anonKey)
            .build()

        return try {
            refreshHttpClient.newCall(request).execute().use { res ->
                val rawBody = res.body?.string()
                if (res.isSuccessful && !rawBody.isNullOrBlank()) {
                    val parsed = gson.fromJson(rawBody, ApiAuthSession::class.java)
                    val newAccess = parsed?.accessToken?.takeIf { it.isNotBlank() } ?: return null
                    saveRefreshedTokens(
                        sessionManager = sessionManager,
                        accessToken = newAccess,
                        newRefreshToken = parsed.refreshToken,
                        fallbackRefreshToken = refreshToken,
                        expiresAt = parsed.expiresAt,
                        expiresIn = parsed.expiresIn
                    )
                } else {
                    if (isPermanentRefreshRevocation(res.code, rawBody)) {
                        sessionManager.clearAuthToken()
                        sessionManager.markSessionRevoked()
                    } else {
                        lastRefreshFailureMs = System.currentTimeMillis()
                    }
                    null
                }
            }
        } catch (_: Exception) {
            // Network interruption / timeout: keep stored tokens intact.
            lastRefreshFailureMs = System.currentTimeMillis()
            null
        }
    }

    fun refreshAccessTokenSync(
        sessionManager: SessionManager,
        failedToken: String? = null
    ): String? {
        synchronized(refreshLock) {
            if (sessionManager.isSessionRevoked()) return null

            val latestToken = sessionManager.getAuthToken()
            if (!latestToken.isNullOrBlank() &&
                latestToken != failedToken &&
                !sessionManager.isAccessTokenExpiringSoon(60L)
            ) {
                return latestToken
            }

            if (failedToken == null &&
                lastRefreshFailureMs > 0L &&
                (System.currentTimeMillis() - lastRefreshFailureMs) < REFRESH_COOLDOWN_MS
            ) {
                return null
            }

            val refreshToken = sessionManager.getRefreshToken() ?: return null
            val refreshUrl = "${currentBaseUrl}api/auth/refresh"
            val payloadJson = gson.toJson(RefreshTokenRequest(refreshToken = refreshToken))
            val request = Request.Builder()
                .url(refreshUrl)
                .post(payloadJson.toRequestBody(jsonMediaType))
                .header("Accept", "application/json")
                .header("Content-Type", "application/json")
                .build()

            try {
                refreshHttpClient.newCall(request).execute().use { res ->
                    val rawBody = res.body?.string()
                    if (res.isSuccessful && !rawBody.isNullOrBlank()) {
                        val parsed = gson.fromJson(rawBody, RefreshTokenResponse::class.java)
                        val newAccessToken = parsed?.session?.accessToken?.takeIf { it.isNotBlank() }
                            ?: parsed?.token?.takeIf { it.isNotBlank() }
                        if (!newAccessToken.isNullOrBlank()) {
                            return saveRefreshedTokens(
                                sessionManager = sessionManager,
                                accessToken = newAccessToken,
                                newRefreshToken = parsed.session?.refreshToken ?: parsed.refreshToken,
                                fallbackRefreshToken = refreshToken,
                                expiresAt = parsed.session?.expiresAt ?: parsed.expiresAt,
                                expiresIn = parsed.session?.expiresIn
                            )
                        }
                    }

                    // Only mark revoked if the server explicitly confirms token revocation.
                    if (isPermanentRefreshRevocation(res.code, rawBody)) {
                        sessionManager.clearAuthToken()
                        sessionManager.markSessionRevoked()
                        return null
                    }
                }
            } catch (_: Exception) {
                // Fall through to direct Supabase Auth refresh (handles Vercel blips/stale route).
            }

            // Direct Supabase Auth fallback keeps sessions alive even when Vercel's
            // /api/auth/refresh ignores JSON body refresh_token (stale deployment) or returns 5xx.
            return tryDirectSupabaseRefresh(sessionManager, refreshToken)
        }
    }

    fun getApiService(context: Context? = null, baseUrl: String = currentBaseUrl): TradigooApiService {
        if (context != null) {
            applicationContext = context.applicationContext
        }

        val normalizedBaseUrl = if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/"

        if (retrofit == null || currentBaseUrl != normalizedBaseUrl) {
            currentBaseUrl = normalizedBaseUrl

            val logging = HttpLoggingInterceptor().apply {
                level = if (BuildConfig.DEBUG) {
                    HttpLoggingInterceptor.Level.BASIC
                } else {
                    HttpLoggingInterceptor.Level.NONE
                }
            }

            val authInterceptor = Interceptor { chain ->
                val original = chain.request()
                val ctx = applicationContext ?: context
                val sessionManager = ctx?.let {
                    try {
                        SessionManager.getInstance(it)
                    } catch (_: Exception) {
                        null
                    }
                }

                val path = original.url.encodedPath
                val bypassAuth = isAuthBypassPath(path)

                var activeToken: String? = null
                if (!bypassAuth && sessionManager != null) {
                    if (sessionManager.isAccessTokenExpiringSoon(90L) &&
                        !sessionManager.getRefreshToken().isNullOrBlank()
                    ) {
                        activeToken = refreshAccessTokenSync(sessionManager)
                    }
                    if (activeToken.isNullOrBlank()) {
                        activeToken = sessionManager.getAuthToken()
                    }
                }

                fun buildRequestWithToken(tokenToUse: String?, isRetry: Boolean): Request {
                    val builder = original.newBuilder()
                        .header("Accept", "application/json")

                    // Preserve multipart boundary headers on file uploads
                    if (original.body !is MultipartBody && original.header("Content-Type") == null) {
                        builder.header("Content-Type", "application/json")
                    }

                    if (!tokenToUse.isNullOrBlank()) {
                        builder.header("Authorization", "Bearer $tokenToUse")
                    }
                    if (isRetry) {
                        builder.header("X-Tradigoo-Retried", "1")
                    }
                    return builder.build()
                }

                val initialRequest = buildRequestWithToken(activeToken, isRetry = false)
                val response = chain.proceed(initialRequest)

                if (!bypassAuth &&
                    sessionManager != null &&
                    original.header("X-Tradigoo-Retried") == null &&
                    isJwtExpiredResponse(response) &&
                    !sessionManager.getRefreshToken().isNullOrBlank()
                ) {
                    val refreshedToken = refreshAccessTokenSync(sessionManager, failedToken = activeToken)
                    if (!refreshedToken.isNullOrBlank()) {
                        response.close()
                        return@Interceptor chain.proceed(buildRequestWithToken(refreshedToken, isRetry = true))
                    }
                }

                response
            }

            val okHttpClient = OkHttpClient.Builder()
                .addInterceptor(authInterceptor)
                .addInterceptor(logging)
                .connectTimeout(20, TimeUnit.SECONDS)
                .readTimeout(25, TimeUnit.SECONDS)
                .writeTimeout(25, TimeUnit.SECONDS)
                .build()

            retrofit = Retrofit.Builder()
                .baseUrl(normalizedBaseUrl)
                .client(okHttpClient)
                .addConverterFactory(GsonConverterFactory.create())
                .build()
        }
        return retrofit!!.create(TradigooApiService::class.java)
    }
}
