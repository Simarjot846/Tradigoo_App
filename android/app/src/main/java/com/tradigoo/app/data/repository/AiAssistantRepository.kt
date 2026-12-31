package com.tradigoo.app.data.repository

import android.content.Context
import com.google.gson.Gson
import com.tradigoo.app.data.api.ApiChatHistoryItem
import com.tradigoo.app.data.api.ApiChatRequest
import com.tradigoo.app.data.api.RetrofitClient
import com.tradigoo.app.domain.model.Resource
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.SocketTimeoutException
import java.net.UnknownHostException

data class AiAssistantAnswer(
    val reply: String,
    val grounded: Boolean,
    val sources: List<String> = emptyList()
)

class AiAssistantRepository(private val context: Context) {

    private val api = RetrofitClient.getApiService(context)
    private val gson = Gson()

    suspend fun askAssistant(
        prompt: String,
        history: List<ApiChatHistoryItem> = emptyList()
    ): Resource<AiAssistantAnswer> = withContext(Dispatchers.IO) {
        val cleanPrompt = prompt.trim()
        if (cleanPrompt.isEmpty()) {
            return@withContext Resource.Error("Please enter a question.")
        }

        try {
            val response = api.askChat(ApiChatRequest(message = cleanPrompt, history = history))
            val body = response.body()
            if (response.isSuccessful && body != null) {
                val answer = body.reply?.takeIf { it.isNotBlank() }
                    ?: body.recommendation?.takeIf { it.isNotBlank() }
                    ?: return@withContext Resource.Error(
                        "The assistant returned an empty response. Please try again."
                    )

                val sourceLabels = body.sources
                    ?.mapNotNull { src ->
                        val title = src.title?.takeIf { it.isNotBlank() }
                        val section = src.section?.takeIf { it.isNotBlank() }
                        when {
                            title != null && section != null -> "$title — $section"
                            title != null -> title
                            section != null -> section
                            else -> null
                        }
                    }
                    ?.distinct()
                    ?: emptyList()

                Resource.Success(
                    AiAssistantAnswer(
                        reply = answer,
                        grounded = body.grounded ?: sourceLabels.isNotEmpty(),
                        sources = sourceLabels
                    )
                )
            } else {
                val rawErr = response.errorBody()?.string()
                val errMsg = formatAssistantError(response.code(), body?.error ?: body?.reply, rawErr)
                Resource.Error(errMsg)
            }
        } catch (_: UnknownHostException) {
            Resource.Error("No internet connection. Please check your network and try again.")
        } catch (_: SocketTimeoutException) {
            Resource.Error("The AI assistant took too long to respond. Please tap Retry.")
        } catch (e: Exception) {
            Resource.Error(
                e.localizedMessage?.takeIf { it.isNotBlank() }
                    ?: "Could not connect to Tradigoo Assistant. Please try again.",
                e
            )
        }
    }

    private fun formatAssistantError(
        statusCode: Int,
        parsedBodyMsg: String?,
        rawBody: String?
    ): String {
        val candidate = parsedBodyMsg?.takeIf { it.isNotBlank() }
            ?: run {
                val clean = rawBody?.trim().orEmpty()
                if (clean.isNotBlank() && !clean.startsWith("<")) {
                    try {
                        val map = gson.fromJson(clean, Map::class.java)
                        (map?.get("error") as? String)?.takeIf { it.isNotBlank() }
                            ?: (map?.get("reply") as? String)?.takeIf { it.isNotBlank() }
                    } catch (_: Exception) {
                        null
                    }
                } else null
            }

        if (!candidate.isNullOrBlank()) {
            // Detect deprecated upstream model error returned by an older server deployment
            if (candidate.contains("llama-3.3-70b-versatile", ignoreCase = true) ||
                candidate.contains("does not exist or you do not have access", ignoreCase = true)
            ) {
                return "AI assistant backend needs redeployment: the live server is calling a deprecated AI model. Please redeploy the updated Tradigoo backend to Vercel, then tap Retry."
            }
            return candidate.take(240)
        }

        return RetrofitClient.extractApiError(
            statusCode = statusCode,
            rawBody = rawBody,
            fallback = "Tradigoo AI Assistant is temporarily unavailable. Please try again."
        )
    }
}
