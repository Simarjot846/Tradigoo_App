package com.tradigoo.app.data.local

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.google.gson.Gson
import com.tradigoo.app.domain.model.User
import com.tradigoo.app.domain.model.UserRole

class SessionManager(context: Context) {

    private val appContext = context.applicationContext

    private val prefs: SharedPreferences = createEncryptedPrefs(appContext)

    private val gson = Gson()

    private fun createEncryptedPrefs(ctx: Context): SharedPreferences {
        fun build(): SharedPreferences {
            val masterKey = MasterKey.Builder(ctx)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            return EncryptedSharedPreferences.create(
                ctx,
                PREFS_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        }

        return try {
            build()
        } catch (_: Exception) {
            // If Android KeyStore keyset was corrupted (e.g. OS upgrade/restore),
            // delete only the corrupted encrypted prefs file and recreate encrypted storage.
            // Never fall back to unencrypted SharedPreferences.
            ctx.deleteSharedPreferences(PREFS_NAME)
            build()
        }
    }

    fun saveAuthToken(token: String) {
        if (token.isNotBlank()) {
            val inferredExp = JwtUtils.extractExpiryEpochSeconds(token)
            prefs.edit().apply {
                putString(KEY_AUTH_TOKEN, token)
                putBoolean(KEY_SESSION_REVOKED, false)
                if (inferredExp != null) {
                    putLong(KEY_TOKEN_EXPIRES_AT, inferredExp)
                }
            }.commit()
        }
    }

    fun saveSessionTokens(
        accessToken: String,
        refreshToken: String? = null,
        expiresAtSec: Long? = null
    ) {
        prefs.edit().apply {
            if (accessToken.isNotBlank()) {
                putString(KEY_AUTH_TOKEN, accessToken)
                putBoolean(KEY_SESSION_REVOKED, false)
            }
            if (!refreshToken.isNullOrBlank()) {
                putString(KEY_REFRESH_TOKEN, refreshToken)
            }
            val effectiveExp = expiresAtSec ?: JwtUtils.extractExpiryEpochSeconds(accessToken)
            if (effectiveExp != null && effectiveExp > 0L) {
                putLong(KEY_TOKEN_EXPIRES_AT, effectiveExp)
            }
        }.commit()
    }

    fun getAuthToken(): String? {
        return prefs.getString(KEY_AUTH_TOKEN, null)?.takeIf { it.isNotBlank() }
    }

    fun getRefreshToken(): String? {
        return prefs.getString(KEY_REFRESH_TOKEN, null)?.takeIf { it.isNotBlank() }
    }

    fun getTokenExpiresAt(): Long? {
        val value = prefs.getLong(KEY_TOKEN_EXPIRES_AT, 0L)
        return if (value > 0L) value else null
    }

    fun isAccessTokenExpiringSoon(bufferSeconds: Long = 90L): Boolean {
        val token = getAuthToken() ?: return !getRefreshToken().isNullOrBlank()
        return JwtUtils.isExpiringSoon(
            jwt = token,
            explicitExpiresAtSec = getTokenExpiresAt(),
            bufferSeconds = bufferSeconds
        )
    }

    fun isAccessTokenExpired(): Boolean {
        val token = getAuthToken() ?: return true
        return JwtUtils.isExpiringSoon(
            jwt = token,
            explicitExpiresAtSec = getTokenExpiresAt(),
            bufferSeconds = 0L
        )
    }

    fun markSessionRevoked() {
        prefs.edit().putBoolean(KEY_SESSION_REVOKED, true).commit()
    }

    fun clearSessionRevoked() {
        prefs.edit().putBoolean(KEY_SESSION_REVOKED, false).commit()
    }

    fun isSessionRevoked(): Boolean {
        return prefs.getBoolean(KEY_SESSION_REVOKED, false)
    }

    fun clearAuthToken() {
        prefs.edit()
            .remove(KEY_AUTH_TOKEN)
            .remove(KEY_REFRESH_TOKEN)
            .remove(KEY_TOKEN_EXPIRES_AT)
            .commit()
    }

    fun hasValidToken(): Boolean {
        return !getAuthToken().isNullOrBlank()
    }

    fun hasRefreshableSession(): Boolean {
        return !getAuthToken().isNullOrBlank() || !getRefreshToken().isNullOrBlank()
    }

    fun saveUser(user: User) {
        val userJson = gson.toJson(user)
        prefs.edit()
            .putString(KEY_USER, userJson)
            .putString(KEY_USER_ROLE, user.role.value)
            .commit()
    }

    fun getUser(): User? {
        val userJson = prefs.getString(KEY_USER, null) ?: return null
        return try {
            gson.fromJson(userJson, User::class.java)
        } catch (_: Exception) {
            null
        }
    }

    fun getUserRole(): UserRole {
        val roleStr = prefs.getString(KEY_USER_ROLE, null)
        return UserRole.fromString(roleStr)
    }

    fun saveSelectedRole(role: UserRole) {
        prefs.edit().putString(KEY_SELECTED_ROLE, role.value).apply()
    }

    fun getSelectedRole(): UserRole {
        val roleStr = prefs.getString(KEY_SELECTED_ROLE, null)
        return UserRole.fromString(roleStr)
    }

    fun isLoggedIn(): Boolean {
        return getUser() != null && hasRefreshableSession() && !isSessionRevoked()
    }

    fun saveFcmToken(token: String) {
        prefs.edit().putString(KEY_FCM_TOKEN, token).apply()
    }

    fun getFcmToken(): String? {
        return prefs.getString(KEY_FCM_TOKEN, null)
    }

    fun savePendingOAuthRole(role: UserRole) {
        prefs.edit().putString(KEY_PENDING_OAUTH_ROLE, role.value).apply()
    }

    fun getPendingOAuthRole(): UserRole {
        val roleStr = prefs.getString(KEY_PENDING_OAUTH_ROLE, null)
        return UserRole.fromString(roleStr ?: getSelectedRole().value)
    }

    fun clearSession() {
        val fcmToken = getFcmToken()
        prefs.edit().clear().apply {
            if (!fcmToken.isNullOrBlank()) {
                putString(KEY_FCM_TOKEN, fcmToken)
            }
        }.commit()
    }

    companion object {
        private const val PREFS_NAME = "tradigoo_secure_session"
        private const val KEY_AUTH_TOKEN = "key_auth_token"
        private const val KEY_REFRESH_TOKEN = "key_refresh_token"
        private const val KEY_TOKEN_EXPIRES_AT = "key_token_expires_at"
        private const val KEY_SESSION_REVOKED = "key_session_revoked"
        private const val KEY_USER = "key_user"
        private const val KEY_USER_ROLE = "key_user_role"
        private const val KEY_SELECTED_ROLE = "key_selected_role"
        private const val KEY_PENDING_OAUTH_ROLE = "key_pending_oauth_role"
        private const val KEY_FCM_TOKEN = "key_fcm_token"

        @Volatile
        private var instance: SessionManager? = null

        fun getInstance(context: Context): SessionManager {
            return instance ?: synchronized(this) {
                instance ?: SessionManager(context.applicationContext).also { instance = it }
            }
        }
    }
}
