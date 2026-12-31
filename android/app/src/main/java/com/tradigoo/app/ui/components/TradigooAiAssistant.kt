package com.tradigoo.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloseFullscreen
import androidx.compose.material.icons.filled.OpenInFull
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tradigoo.app.data.api.ApiChatHistoryItem
import com.tradigoo.app.data.repository.AiAssistantRepository
import com.tradigoo.app.domain.model.Resource
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.theme.*
import kotlinx.coroutines.launch

data class ChatMessage(
    val sender: String,
    val text: String,
    val isUser: Boolean,
    val isError: Boolean = false,
    val retryPrompt: String? = null,
    val sources: List<String> = emptyList(),
    val timestamp: Long = System.currentTimeMillis()
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TradigooAiAssistantDialog(
    role: UserRole,
    onDismiss: () -> Unit,
    conversationHistory: MutableList<ChatMessage>? = null
) {
    val context = LocalContext.current
    val configuration = LocalConfiguration.current
    val repository = remember { AiAssistantRepository(context) }
    val coroutineScope = rememberCoroutineScope()
    val listState = rememberLazyListState()

    var inputText by remember { mutableStateOf("") }
    var isLoading by remember { mutableStateOf(false) }
    var isExpanded by remember { mutableStateOf(false) }

    val initialMessage = if (role == UserRole.WHOLESALER) {
        "Hello! I am your Tradigoo Trade Assistant. Ask about wholesale MOQs, escrow payout releases, or GST verification."
    } else {
        "Hello! I am Tradigoo's Sourcing Assistant. Ask about bulk sourcing, escrow protection, or 24-hour delivery inspection."
    }

    val fallbackMessages = remember {
        mutableStateListOf(
            ChatMessage(sender = "Tradigoo Assistant", text = initialMessage, isUser = false)
        )
    }
    val messages = conversationHistory ?: fallbackMessages

    LaunchedEffect(Unit) {
        if (messages.isEmpty()) {
            messages.add(ChatMessage(sender = "Tradigoo Assistant", text = initialMessage, isUser = false))
        }
    }

    val samplePrompts = if (role == UserRole.WHOLESALER) {
        listOf(
            "How do I set wholesale MOQs?",
            "How does escrow payout release work?",
            "Explain 24h inspection",
            "How are credibility points earned?"
        )
    } else {
        listOf(
            "How does escrow protection work?",
            "What is 24h delivery inspection?",
            "How do I verify delivery OTP?",
            "How to report damaged goods?"
        )
    }

    LaunchedEffect(messages.size, isLoading) {
        if (messages.isNotEmpty()) {
            listState.animateScrollToItem(messages.size - 1)
        }
    }

    fun sendMessage(prompt: String, appendUserBubble: Boolean = true) {
        val clean = prompt.trim()
        if (clean.isEmpty() || isLoading) return

        val history = messages
            .drop(1)
            .filter { !it.isError }
            .takeLast(6)
            .map { msg ->
                ApiChatHistoryItem(
                    role = if (msg.isUser) "user" else "assistant",
                    content = msg.text
                )
            }

        if (appendUserBubble) {
            messages.add(ChatMessage(sender = "You", text = clean, isUser = true))
        }
        isLoading = true
        coroutineScope.launch {
            when (val result = repository.askAssistant(clean, history)) {
                is Resource.Success -> {
                    messages.add(
                        ChatMessage(
                            sender = "Tradigoo Assistant",
                            text = result.data.reply,
                            isUser = false,
                            sources = result.data.sources
                        )
                    )
                }
                is Resource.Error -> {
                    messages.add(
                        ChatMessage(
                            sender = "Tradigoo Assistant",
                            text = result.message,
                            isUser = false,
                            isError = true,
                            retryPrompt = clean
                        )
                    )
                }
                else -> {}
            }
            isLoading = false
        }
    }

    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val screenHeight = configuration.screenHeightDp.dp
    val targetSheetHeight = (screenHeight * if (isExpanded) 0.85f else 0.62f).coerceAtLeast(340.dp)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = TradigooRadius.sheet, topEnd = TradigooRadius.sheet),
        containerColor = TradigooSurface,
        contentColor = TradigooTextPrimary,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 10.dp, bottom = 4.dp)
                    .width(40.dp)
                    .height(4.dp)
                    .clip(CircleShape)
                    .background(TradigooCardBorder)
            )
        },
        contentWindowInsets = { WindowInsets(0, 0, 0, 0) }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .height(targetSheetHeight)
                .navigationBarsPadding()
                .imePadding()
        ) {
            // Compact Header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = TradigooSpacing.lg, vertical = TradigooSpacing.sm),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier.weight(1f),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(TradigooNavy),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Default.AutoAwesome,
                            contentDescription = null,
                            tint = TradigooGoldLight,
                            modifier = Modifier.size(17.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                    Column {
                        Text(
                            text = "Tradigoo Assistant",
                            style = MaterialTheme.typography.titleMedium,
                            color = TradigooTextPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "Verified Knowledge-Base & Live Catalog",
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(
                        onClick = { isExpanded = !isExpanded },
                        modifier = Modifier.size(34.dp)
                    ) {
                        Icon(
                            imageVector = if (isExpanded) Icons.Default.CloseFullscreen else Icons.Default.OpenInFull,
                            contentDescription = if (isExpanded) "Compact view" else "Expand",
                            tint = TradigooTextSecondary,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier.size(34.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Close assistant",
                            tint = TradigooTextSecondary,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }

            HorizontalDivider(color = TradigooDivider)

            // Horizontally Scrollable Suggested Prompts
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm),
                contentPadding = PaddingValues(horizontal = TradigooSpacing.lg, vertical = TradigooSpacing.sm),
                modifier = Modifier.fillMaxWidth()
            ) {
                items(samplePrompts) { prompt ->
                    Surface(
                        onClick = { sendMessage(prompt) },
                        enabled = !isLoading,
                        shape = RoundedCornerShape(TradigooRadius.pill),
                        color = TradigooNavyBg,
                        border = BorderStroke(TradigooBorder.hairline, TradigooNavyMuted)
                    ) {
                        Text(
                            text = prompt,
                            style = MaterialTheme.typography.labelSmall,
                            color = TradigooNavy,
                            maxLines = 1,
                            softWrap = false,
                            modifier = Modifier.padding(horizontal = TradigooSpacing.md, vertical = 6.dp)
                        )
                    }
                }
            }

            // Independently Scrollable Chat Thread
            LazyColumn(
                state = listState,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                contentPadding = PaddingValues(horizontal = TradigooSpacing.lg, vertical = TradigooSpacing.sm),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
            ) {
                items(messages) { msg ->
                    ChatBubble(
                        message = msg,
                        canRetry = !isLoading && msg.isError && !msg.retryPrompt.isNullOrBlank(),
                        onRetry = {
                            val retryText = msg.retryPrompt
                            if (!retryText.isNullOrBlank()) {
                                messages.remove(msg)
                                sendMessage(retryText, appendUserBubble = false)
                            }
                        }
                    )
                }

                if (isLoading) {
                    item {
                        Row(
                            modifier = Modifier.padding(vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(16.dp),
                                strokeWidth = 2.dp,
                                color = TradigooNavy
                            )
                            Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                            Text(
                                text = "Fetching verified Tradigoo answer...",
                                style = MaterialTheme.typography.bodySmall,
                                color = TradigooTextSecondary
                            )
                        }
                    }
                }
            }

            // Bottom Input Composer
            Surface(
                color = TradigooSurface,
                tonalElevation = 1.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column {
                    HorizontalDivider(color = TradigooDivider)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = TradigooSpacing.md, vertical = TradigooSpacing.sm),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = inputText,
                            onValueChange = { inputText = it },
                            textStyle = MaterialTheme.typography.bodyLarge,
                            placeholder = {
                                Text(
                                    text = "Ask about escrow, orders, or products...",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = TradigooTextTertiary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(TradigooRadius.lg),
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                            keyboardActions = KeyboardActions(
                                onSend = {
                                    val prompt = inputText.trim()
                                    if (prompt.isNotEmpty() && !isLoading) {
                                        inputText = ""
                                        sendMessage(prompt)
                                    }
                                }
                            ),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = TradigooNavy,
                                unfocusedBorderColor = TradigooCardBorder,
                                focusedContainerColor = TradigooSurfaceSubtle,
                                unfocusedContainerColor = TradigooSurfaceSubtle,
                                cursorColor = TradigooNavy
                            ),
                            maxLines = 3
                        )

                        Spacer(modifier = Modifier.width(TradigooSpacing.sm))

                        IconButton(
                            enabled = inputText.isNotBlank() && !isLoading,
                            onClick = {
                                val prompt = inputText.trim()
                                if (prompt.isNotEmpty()) {
                                    inputText = ""
                                    sendMessage(prompt)
                                }
                            },
                            modifier = Modifier
                                .size(44.dp)
                                .clip(CircleShape)
                                .background(
                                    if (inputText.isNotBlank() && !isLoading) TradigooNavy else TradigooBorderStrong
                                )
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.Send,
                                contentDescription = "Send",
                                tint = if (inputText.isNotBlank() && !isLoading) TradigooGoldLight else Color.White,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ChatBubble(
    message: ChatMessage,
    canRetry: Boolean = false,
    onRetry: () -> Unit = {}
) {
    val alignment = if (message.isUser) Alignment.End else Alignment.Start
    val bg = when {
        message.isUser -> TradigooNavy
        message.isError -> StatusErrorBg
        else -> TradigooSurfaceSubtle
    }
    val border = when {
        message.isUser -> null
        message.isError -> BorderStroke(TradigooBorder.hairline, StatusErrorBorder)
        else -> BorderStroke(TradigooBorder.hairline, TradigooCardBorder)
    }
    val textColor = when {
        message.isUser -> Color.White
        message.isError -> StatusError
        else -> TradigooTextPrimary
    }

    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = alignment
    ) {
        Surface(
            shape = RoundedCornerShape(
                topStart = TradigooRadius.lg,
                topEnd = TradigooRadius.lg,
                bottomStart = if (message.isUser) TradigooRadius.lg else TradigooRadius.xs,
                bottomEnd = if (message.isUser) TradigooRadius.xs else TradigooRadius.lg
            ),
            color = bg,
            border = border,
            modifier = Modifier.widthIn(max = 304.dp)
        ) {
            Column(modifier = Modifier.padding(TradigooSpacing.md)) {
                if (!message.isUser) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        if (message.isError) {
                            Icon(
                                imageVector = Icons.Outlined.ErrorOutline,
                                contentDescription = null,
                                tint = StatusError,
                                modifier = Modifier.size(13.dp)
                            )
                        }
                        Text(
                            text = if (message.isError) "Assistant Error" else message.sender,
                            style = MaterialTheme.typography.labelSmall,
                            color = if (message.isError) StatusError else TradigooGoldDark
                        )
                    }
                    Spacer(modifier = Modifier.height(3.dp))
                }
                Text(
                    text = message.text,
                    style = MaterialTheme.typography.bodyMedium,
                    color = textColor
                )
                if (canRetry) {
                    Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        modifier = Modifier
                            .clip(RoundedCornerShape(TradigooRadius.sm))
                            .background(TradigooSurface)
                            .clickable { onRetry() }
                            .padding(horizontal = TradigooSpacing.sm, vertical = 4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Refresh,
                            contentDescription = "Retry",
                            tint = TradigooNavy,
                            modifier = Modifier.size(13.dp)
                        )
                        Text(
                            text = "Retry",
                            style = MaterialTheme.typography.labelSmall,
                            color = TradigooNavy
                        )
                    }
                }
                if (!message.isUser && !message.isError && message.sources.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                    HorizontalDivider(color = TradigooDivider)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Sources:",
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                        color = TradigooTextTertiary
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    message.sources.take(3).forEach { source ->
                        Text(
                            text = "• $source",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontWeight = FontWeight.Normal,
                                fontSize = 10.sp
                            ),
                            color = TradigooNavy,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
}
