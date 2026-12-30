package com.tradigoo.app.ui.screens.splash

import androidx.compose.animation.core.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.scale
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.tradigoo.app.R
import com.tradigoo.app.data.local.SessionManager
import com.tradigoo.app.data.repository.AuthRepository
import com.tradigoo.app.domain.model.Resource
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.theme.*
import kotlinx.coroutines.delay

@Composable
fun SplashScreen(
    onNavigateToWelcome: () -> Unit,
    onNavigateToRetailer: () -> Unit,
    onNavigateToWholesaler: () -> Unit,
    onNavigateToEmployee: () -> Unit,
    onNavigateToFounder: () -> Unit
) {
    val context = LocalContext.current
    val sessionManager = remember { SessionManager.getInstance(context) }
    val authRepository = remember { AuthRepository(context) }

    var startAnimation by remember { mutableStateOf(false) }

    val scale by animateFloatAsState(
        targetValue = if (startAnimation) 1.0f else 0.94f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioNoBouncy,
            stiffness = Spring.StiffnessMediumLow
        ),
        label = "logo_scale"
    )

    val alpha by animateFloatAsState(
        targetValue = if (startAnimation) 1.0f else 0.0f,
        animationSpec = tween(durationMillis = 500),
        label = "logo_alpha"
    )

    LaunchedEffect(key1 = true) {
        startAnimation = true
        delay(1100)

        if (sessionManager.isLoggedIn()) {
            val verifiedRole = when (val profileResult = authRepository.refreshProfile()) {
                is Resource.Success -> profileResult.data.role
                is Resource.Error -> {
                    if (!sessionManager.isLoggedIn()) {
                        onNavigateToWelcome()
                        return@LaunchedEffect
                    }
                    sessionManager.getUserRole()
                }
                else -> sessionManager.getUserRole()
            }

            when (verifiedRole) {
                UserRole.FOUNDER -> onNavigateToFounder()
                UserRole.EMPLOYEE -> onNavigateToEmployee()
                UserRole.WHOLESALER -> onNavigateToWholesaler()
                else -> onNavigateToRetailer()
            }
        } else {
            sessionManager.clearSession()
            onNavigateToWelcome()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
            modifier = Modifier
                .scale(scale)
                .alpha(alpha)
                .padding(TradigooSpacing.xxxl)
        ) {
            Image(
                painter = painterResource(id = R.drawable.ic_tradigoo_app_icon),
                contentDescription = "Tradigoo",
                modifier = Modifier.size(84.dp),
                contentScale = ContentScale.Fit
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.md))

            Image(
                painter = painterResource(id = R.drawable.logo_tradigoo),
                contentDescription = "Tradigoo",
                modifier = Modifier
                    .width(168.dp)
                    .height(40.dp),
                contentScale = ContentScale.Fit
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.sm))

            Text(
                text = "Smarter Sourcing. Safer Transactions.",
                style = MaterialTheme.typography.bodyMedium,
                color = TradigooTextSecondary
            )
        }

        Box(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(bottom = TradigooSpacing.xl)
                .alpha(alpha)
        ) {
            Text(
                text = "Escrow-Protected B2B Wholesale Platform",
                style = MaterialTheme.typography.labelSmall,
                color = TradigooNavy.copy(alpha = 0.65f)
            )
        }
    }
}
