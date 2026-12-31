package com.tradigoo.app.data.repository

import android.content.Context
import com.tradigoo.app.data.api.ApiNotificationItem
import com.tradigoo.app.data.api.RegisterTokenRequest
import com.tradigoo.app.data.api.RetrofitClient
import com.tradigoo.app.domain.model.Resource
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class NotificationFeed(
    val items: List<ApiNotificationItem>,
    val unreadCount: Int
)

class NotificationRepository(private val context: Context) {

    private val api = RetrofitClient.getApiService(context)

    suspend fun getNotifications(
        unreadOnly: Boolean = false,
        limit: Int = 40
    ): Resource<NotificationFeed> = withContext(Dispatchers.IO) {
        try {
            val response = api.getNotifications(limit = limit, unreadOnly = unreadOnly)
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Resource.Success(
                    NotificationFeed(
                        items = body.notifications ?: emptyList(),
                        unreadCount = body.unreadCount ?: 0
                    )
                )
            } else if (response.code() == 404) {
                // Gracefully return empty feed if notifications endpoint is not deployed yet
                Resource.Success(NotificationFeed(items = emptyList(), unreadCount = 0))
            } else {
                Resource.Error(
                    body?.error ?: RetrofitClient.extractApiError(
                        response.code(),
                        response.errorBody()?.string(),
                        "Could not load notifications."
                    )
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Network error loading notifications", e)
        }
    }

    suspend fun markRead(notificationId: String): Resource<Boolean> = withContext(Dispatchers.IO) {
        try {
            val response = api.markNotificationRead(notificationId)
            if (response.isSuccessful) {
                Resource.Success(true)
            } else {
                Resource.Error("Could not mark notification as read")
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Network error updating notification", e)
        }
    }

    suspend fun markAllRead(): Resource<Boolean> = withContext(Dispatchers.IO) {
        try {
            val response = api.markAllNotificationsRead()
            if (response.isSuccessful) {
                Resource.Success(true)
            } else {
                Resource.Error("Could not mark notifications as read")
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Network error updating notifications", e)
        }
    }

    suspend fun deregisterDeviceToken(token: String? = null) = withContext(Dispatchers.IO) {
        try {
            api.deregisterFcmToken(
                RegisterTokenRequest(
                    userId = null,
                    token = token ?: "",
                    role = null,
                    platform = "android"
                )
            )
        } catch (_: Exception) {
            // Non-blocking logout cleanup
        }
    }
}
