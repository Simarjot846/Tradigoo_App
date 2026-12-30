package com.tradigoo.app.ui.screens.employee

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.data.api.ApiSupportTicket
import com.tradigoo.app.data.local.SessionManager
import com.tradigoo.app.data.repository.AuthRepository
import com.tradigoo.app.data.repository.SupportTicketRepository
import com.tradigoo.app.domain.model.Resource
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EmployeePortalScreen(
    onLogout: () -> Unit
) {
    val context = LocalContext.current
    val repository = remember { SupportTicketRepository(context) }
    val authRepository = remember { AuthRepository(context) }
    val sessionManager = remember { SessionManager.getInstance(context) }
    val currentUser = sessionManager.getUser()
    val coroutineScope = rememberCoroutineScope()
    val snackbarHostState = remember { SnackbarHostState() }

    var tickets by remember { mutableStateOf<List<ApiSupportTicket>>(emptyList()) }
    var isLoading by remember { mutableStateOf(true) }
    var isUpdatingTicket by remember { mutableStateOf(false) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var selectedFilter by remember { mutableStateOf("ALL") }
    var selectedTicket by remember { mutableStateOf<ApiSupportTicket?>(null) }

    var showActionDialog by remember { mutableStateOf(false) }
    var actionNoteText by remember { mutableStateOf("") }
    var actionReplyText by remember { mutableStateOf("") }
    var actionType by remember { mutableStateOf("NOTE") }
    var newStatusChoice by remember { mutableStateOf("IN_PROGRESS") }

    fun refreshTickets() {
        isLoading = true
        loadError = null
        coroutineScope.launch {
            when (val res = repository.getTickets()) {
                is Resource.Success -> tickets = res.data
                is Resource.Error -> {
                    loadError = res.message
                    snackbarHostState.showSnackbar(res.message)
                }
                else -> {}
            }
            isLoading = false
        }
    }

    LaunchedEffect(Unit) { refreshTickets() }

    val filteredTickets = remember(tickets, selectedFilter) {
        if (selectedFilter == "ALL") tickets
        else tickets.filter { it.status.equals(selectedFilter, ignoreCase = true) }
    }

    val newCount = tickets.count { it.status.equals("NEW", ignoreCase = true) }
    val inProgressCount = tickets.count { it.status.equals("IN_PROGRESS", ignoreCase = true) }
    val resolvedCount = tickets.count { it.status.equals("RESOLVED", ignoreCase = true) }
    val escalatedCount = tickets.count { it.status.equals("ESCALATED", ignoreCase = true) }

    Scaffold(
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        topBar = {
            Column {
                TopAppBar(
                    windowInsets = WindowInsets.statusBars,
                    title = {
                        Column {
                            Text(
                                text = "Operations Hub",
                                style = MaterialTheme.typography.headlineSmall,
                                color = TradigooTextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = currentUser?.email ?: "Support Team",
                                style = MaterialTheme.typography.bodySmall,
                                color = TradigooTextSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    },
                    actions = {
                        IconButton(onClick = { refreshTickets() }) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = "Refresh",
                                tint = TradigooNavy,
                                modifier = Modifier.size(TradigooIconSize.lg)
                            )
                        }
                        IconButton(
                            onClick = {
                                authRepository.logout()
                                onLogout()
                            }
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Outlined.Logout,
                                contentDescription = "Sign Out",
                                tint = StatusError,
                                modifier = Modifier.size(TradigooIconSize.lg)
                            )
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = TradigooSurface)
                )
                HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
            }
        },
        containerColor = TradigooBackground
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .navigationBarsPadding()
                .padding(horizontal = TradigooSpacing.screenHorizontal, vertical = TradigooSpacing.md),
            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
        ) {
            // Compact Ticket Count Strip
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
            ) {
                MetricChip(label = "New", count = newCount, color = TradigooNavy, modifier = Modifier.weight(1f))
                MetricChip(label = "Active", count = inProgressCount, color = TradigooAmber, modifier = Modifier.weight(1f))
                MetricChip(label = "Escalated", count = escalatedCount, color = StatusError, modifier = Modifier.weight(1f))
                MetricChip(label = "Resolved", count = resolvedCount, color = TradigooEmeraldDark, modifier = Modifier.weight(1f))
            }

            // Pill Filter Bar
            val filterOptions = listOf("ALL", "NEW", "ASSIGNED", "IN_PROGRESS", "ESCALATED", "RESOLVED")
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(filterOptions) { opt ->
                    val selected = selectedFilter == opt
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(TradigooRadius.pill))
                            .background(if (selected) TradigooNavy else TradigooSurface)
                            .border(
                                TradigooBorder.hairline,
                                if (selected) TradigooNavy else TradigooCardBorder,
                                RoundedCornerShape(TradigooRadius.pill)
                            )
                            .clickable { selectedFilter = opt }
                            .padding(horizontal = TradigooSpacing.md, vertical = 6.dp)
                    ) {
                        Text(
                            text = opt.replace("_", " "),
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                            ),
                            color = if (selected) Color.White else TradigooTextSecondary,
                            maxLines = 1,
                            softWrap = false
                        )
                    }
                }
            }

            if (isLoading) {
                ProductListSkeleton(count = 4)
            } else if (loadError != null && tickets.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    TradigooEmptyState(
                        icon = Icons.Outlined.ErrorOutline,
                        iconTint = StatusError,
                        iconBackground = StatusErrorBg,
                        title = "Couldn't load tickets",
                        message = loadError ?: "Unable to reach support queue.",
                        actionLabel = "Retry",
                        onActionClick = { refreshTickets() }
                    )
                }
            } else if (filteredTickets.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    TradigooEmptyState(
                        icon = Icons.Outlined.CheckCircle,
                        iconTint = TradigooEmerald,
                        iconBackground = TradigooEmeraldBg,
                        title = "No tickets in this queue",
                        message = "All customer inquiries for this filter are up to date."
                    )
                }
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(bottom = TradigooSpacing.xl),
                    verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                ) {
                    items(filteredTickets, key = { it.id }) { ticket ->
                        TicketCard(ticket = ticket, onClick = { selectedTicket = ticket })
                    }
                }
            }
        }
    }

    if (selectedTicket != null) {
        val ticket = selectedTicket!!
        AlertDialog(
            onDismissRequest = { selectedTicket = null },
            containerColor = TradigooSurface,
            title = {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${ticket.ticketNumber} · ${ticket.category}",
                        style = MaterialTheme.typography.titleMedium,
                        modifier = Modifier.weight(1f)
                    )
                    Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                    TicketStatusBadge(status = ticket.status)
                }
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(text = ticket.subject, style = MaterialTheme.typography.titleSmall, color = TradigooTextPrimary)
                    Text(text = "Customer: ${ticket.customerName} (${ticket.customerEmail})", style = MaterialTheme.typography.bodySmall)
                    if (ticket.createdAt.isNotBlank()) {
                        Text(text = "Opened: ${formatIsoDate(ticket.createdAt)}", style = MaterialTheme.typography.labelSmall, color = TradigooTextTertiary)
                    }
                    if (ticket.orderId != null) {
                        Text(text = "Order: #${ticket.orderId.take(8).uppercase()}", style = MaterialTheme.typography.bodySmall, color = TradigooNavy)
                    }
                    if (ticket.assignedTo != null) {
                        Text(text = "Assigned: ${ticket.assignedTo}", style = MaterialTheme.typography.bodySmall)
                    }

                    HorizontalDivider(color = TradigooDivider, modifier = Modifier.padding(vertical = TradigooSpacing.xs))

                    Text(text = "Internal Notes (${ticket.internalNotes.size})", style = MaterialTheme.typography.labelMedium)
                    if (ticket.internalNotes.isEmpty()) {
                        Text(text = "No internal notes yet.", style = MaterialTheme.typography.bodySmall, color = TradigooTextTertiary)
                    } else {
                        ticket.internalNotes.forEach { note ->
                            Text(text = "• $note", style = MaterialTheme.typography.bodySmall)
                        }
                    }

                    if (!ticket.resolutionNotes.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Resolution: ${ticket.resolutionNotes}",
                            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                            color = TradigooEmeraldDark
                        )
                    }
                }
            },
            confirmButton = {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    TradigooCompactButton(
                        text = "Note",
                        onClick = {
                            actionType = "NOTE"
                            showActionDialog = true
                        }
                    )
                    TradigooCompactButton(
                        text = "Reply",
                        containerColor = TradigooEmerald,
                        onClick = {
                            actionType = "REPLY"
                            showActionDialog = true
                        }
                    )
                    TradigooCompactButton(
                        text = "Status",
                        containerColor = TradigooGoldDark,
                        onClick = {
                            actionType = "STATUS"
                            newStatusChoice = ticket.status
                            showActionDialog = true
                        }
                    )
                }
            },
            dismissButton = {
                TextButton(onClick = { selectedTicket = null }) { Text("Close") }
            }
        )
    }

    if (showActionDialog && selectedTicket != null) {
        val ticket = selectedTicket!!
        AlertDialog(
            onDismissRequest = { if (!isUpdatingTicket) showActionDialog = false },
            containerColor = TradigooSurface,
            title = {
                Text(
                    text = when (actionType) {
                        "NOTE" -> "Add Internal Note"
                        "REPLY" -> "Send Customer Reply"
                        "STATUS" -> "Change Ticket Status"
                        else -> "Update Ticket"
                    },
                    style = MaterialTheme.typography.titleLarge
                )
            },
            text = {
                Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                    when (actionType) {
                        "NOTE" -> {
                            OutlinedTextField(
                                value = actionNoteText,
                                onValueChange = { actionNoteText = it },
                                placeholder = { Text("Enter internal investigation note...") },
                                shape = RoundedCornerShape(TradigooRadius.lg),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        "REPLY" -> {
                            OutlinedTextField(
                                value = actionReplyText,
                                onValueChange = { actionReplyText = it },
                                placeholder = { Text("Type official response to customer...") },
                                shape = RoundedCornerShape(TradigooRadius.lg),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        "STATUS" -> {
                            val statuses = listOf("ASSIGNED", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "ESCALATED", "RESOLVED", "CLOSED")
                            statuses.forEach { st ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { newStatusChoice = st }
                                        .padding(vertical = 2.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    RadioButton(selected = newStatusChoice == st, onClick = { newStatusChoice = st })
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(st.replace("_", " "), style = MaterialTheme.typography.bodyMedium, color = TradigooTextPrimary)
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                val canSubmit = !isUpdatingTicket && when (actionType) {
                    "NOTE" -> actionNoteText.isNotBlank()
                    "REPLY" -> actionReplyText.isNotBlank()
                    else -> true
                }
                Button(
                    enabled = canSubmit,
                    shape = RoundedCornerShape(TradigooRadius.sm),
                    colors = ButtonDefaults.buttonColors(containerColor = TradigooNavy),
                    onClick = {
                        coroutineScope.launch {
                            isUpdatingTicket = true
                            val result = when (actionType) {
                                "NOTE" -> repository.updateTicket(
                                    id = ticket.id,
                                    internalNote = actionNoteText.trim(),
                                    senderName = currentUser?.name ?: "Support Agent"
                                )
                                "REPLY" -> repository.updateTicket(
                                    id = ticket.id,
                                    replyMessage = actionReplyText.trim(),
                                    senderName = currentUser?.name ?: "Support Agent"
                                )
                                else -> repository.updateTicket(
                                    id = ticket.id,
                                    status = newStatusChoice,
                                    assignedTo = currentUser?.email ?: "Operations Staff"
                                )
                            }
                            isUpdatingTicket = false

                            when (result) {
                                is Resource.Success -> {
                                    actionNoteText = ""
                                    actionReplyText = ""
                                    showActionDialog = false
                                    selectedTicket = null
                                    snackbarHostState.showSnackbar("Ticket ${ticket.ticketNumber} updated.")
                                    refreshTickets()
                                }
                                is Resource.Error -> snackbarHostState.showSnackbar(result.message)
                                else -> {}
                            }
                        }
                    }
                ) {
                    Text(
                        text = if (isUpdatingTicket) "Updating..." else "Apply",
                        style = MaterialTheme.typography.labelLarge,
                        color = Color.White
                    )
                }
            },
            dismissButton = {
                TextButton(enabled = !isUpdatingTicket, onClick = { showActionDialog = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun TicketCard(ticket: ApiSupportTicket, onClick: () -> Unit) {
    TradigooCard(
        cornerRadius = TradigooRadius.lg,
        contentPadding = PaddingValues(TradigooSpacing.cardPadding),
        onClick = onClick
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(text = ticket.ticketNumber, style = MaterialTheme.typography.labelSmall, color = TradigooNavy)
            TicketStatusBadge(status = ticket.status)
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(text = ticket.subject, style = MaterialTheme.typography.titleSmall, color = TradigooTextPrimary)
        Spacer(modifier = Modifier.height(2.dp))
        Text(text = "${ticket.customerName} · ${ticket.category}", style = MaterialTheme.typography.bodySmall, color = TradigooTextSecondary)
    }
}

@Composable
private fun TicketStatusBadge(status: String) {
    val (bg, fg) = when (status.uppercase()) {
        "NEW" -> Pair(TradigooNavyBg, TradigooNavy)
        "ASSIGNED", "IN_PROGRESS", "WAITING_FOR_CUSTOMER" -> Pair(TradigooAmberBg, TradigooAmber)
        "ESCALATED" -> Pair(StatusErrorBg, StatusError)
        "RESOLVED", "CLOSED" -> Pair(TradigooEmeraldBg, TradigooEmeraldDark)
        else -> Pair(TradigooSurfaceElevated, TradigooTextSecondary)
    }

    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(TradigooRadius.xs))
            .background(bg)
            .padding(horizontal = TradigooSpacing.sm, vertical = 2.dp)
    ) {
        Text(
            text = status.replace("_", " "),
            style = MaterialTheme.typography.labelSmall,
            color = fg,
            maxLines = 1,
            softWrap = false
        )
    }
}

@Composable
private fun MetricChip(label: String, count: Int, color: Color, modifier: Modifier = Modifier) {
    TradigooCard(
        cornerRadius = TradigooRadius.lg,
        contentPadding = PaddingValues(vertical = TradigooSpacing.sm, horizontal = TradigooSpacing.xs),
        modifier = modifier
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = count.toString(),
                style = TradigooTextStyles.kpiValue,
                color = color,
                maxLines = 1
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
                color = TradigooTextSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
