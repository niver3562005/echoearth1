package com.example.ui.navigation

import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.R
import com.example.ui.screens.dashboard.DashboardScreen
import com.example.ui.screens.evidence.EvidenceCentreScreen
import com.example.ui.screens.map.LiveMapScreen
import com.example.ui.screens.memory.EnvironmentalMemoryScreen
import com.example.ui.screens.submit.SubmitObservationScreen
import com.example.ui.theme.AcousticTeal
import com.example.ui.theme.CanopyOutlineSubtle
import com.example.ui.theme.DeepCanopyContainer
import com.example.ui.theme.ForestEmerald

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EchoEarthAppShell(
    currentUserId: String,
    userDisplayName: String?,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier,
    navController: NavHostController = rememberNavController()
) {
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route ?: EchoEarthDestination.DASHBOARD.route
    val currentDestination = EchoEarthDestination.entries.firstOrNull { it.route == currentRoute }
        ?: EchoEarthDestination.DASHBOARD

    val navigateTo: (EchoEarthDestination) -> Unit = { destination ->
        navController.navigate(destination.route) {
            popUpTo(navController.graph.findStartDestination().id) {
                saveState = true
            }
            launchSingleTop = true
            restoreState = true
        }
    }

    BoxWithConstraints(modifier = modifier.fillMaxSize()) {
        val useNavigationRail = maxWidth >= 600.dp

        if (useNavigationRail) {
            Row(modifier = Modifier.fillMaxSize()) {
                NavigationRail(
                    modifier = Modifier.fillMaxHeight(),
                    containerColor = MaterialTheme.colorScheme.surface,
                    contentColor = MaterialTheme.colorScheme.onSurface,
                    windowInsets = WindowInsets.safeDrawing
                ) {
                    Spacer(modifier = Modifier.size(8.dp))
                    Image(
                        painter = painterResource(id = R.drawable.ic_echoearth_logo),
                        contentDescription = "EchoEarth emblem",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(10.dp))
                    )
                    Spacer(modifier = Modifier.size(16.dp))
                    EchoEarthDestination.entries.forEach { destination ->
                        val selected = currentRoute == destination.route
                        NavigationRailItem(
                            selected = selected,
                            onClick = { navigateTo(destination) },
                            icon = {
                                Icon(
                                    imageVector = if (selected) destination.selectedIcon else destination.unselectedIcon,
                                    contentDescription = destination.title
                                )
                            },
                            label = {
                                Text(
                                    text = destination.navLabel,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            colors = NavigationRailItemDefaults.colors(
                                selectedIconColor = ForestEmerald,
                                selectedTextColor = ForestEmerald,
                                indicatorColor = DeepCanopyContainer,
                                unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                            ),
                            modifier = Modifier.testTag(destination.testTag)
                        )
                    }
                }

                Scaffold(
                    modifier = Modifier.weight(1f),
                    containerColor = MaterialTheme.colorScheme.background,
                    contentWindowInsets = WindowInsets.safeDrawing,
                    topBar = {
                        EchoEarthTopBar(
                            currentDestination = currentDestination,
                            userDisplayName = userDisplayName,
                            onSignOut = onSignOut
                        )
                    }
                ) { innerPadding ->
                    EchoEarthNavHost(
                        currentUserId = currentUserId,
                        navController = navController,
                        onNavigateTo = navigateTo,
                        modifier = Modifier.padding(innerPadding)
                    )
                }
            }
        } else {
            Scaffold(
                modifier = Modifier.fillMaxSize(),
                containerColor = MaterialTheme.colorScheme.background,
                contentWindowInsets = WindowInsets.safeDrawing,
                topBar = {
                    EchoEarthTopBar(
                        currentDestination = currentDestination,
                        userDisplayName = userDisplayName,
                        onSignOut = onSignOut
                    )
                },
                bottomBar = {
                    NavigationBar(
                        containerColor = MaterialTheme.colorScheme.surface,
                        contentColor = MaterialTheme.colorScheme.onSurface,
                        windowInsets = WindowInsets.navigationBars
                    ) {
                        EchoEarthDestination.entries.forEach { destination ->
                            val selected = currentRoute == destination.route
                            NavigationBarItem(
                                selected = selected,
                                onClick = { navigateTo(destination) },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) destination.selectedIcon else destination.unselectedIcon,
                                        contentDescription = destination.title
                                    )
                                },
                                label = {
                                    Text(
                                        text = destination.navLabel,
                                        style = MaterialTheme.typography.labelSmall,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                },
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = ForestEmerald,
                                    selectedTextColor = ForestEmerald,
                                    indicatorColor = DeepCanopyContainer,
                                    unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                    unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                                ),
                                modifier = Modifier.testTag(destination.testTag)
                            )
                        }
                    }
                }
            ) { innerPadding ->
                EchoEarthNavHost(
                    currentUserId = currentUserId,
                    navController = navController,
                    onNavigateTo = navigateTo,
                    modifier = Modifier.padding(innerPadding)
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EchoEarthTopBar(
    currentDestination: EchoEarthDestination,
    userDisplayName: String?,
    onSignOut: () -> Unit
) {
    TopAppBar(
        title = {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Image(
                    painter = painterResource(id = R.drawable.ic_echoearth_logo),
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(28.dp)
                        .clip(RoundedCornerShape(7.dp))
                )
                Text(
                    text = currentDestination.title,
                    style = MaterialTheme.typography.titleLarge,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        },
        actions = {
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = MaterialTheme.colorScheme.surfaceContainerHigh,
                border = BorderStroke(1.dp, CanopyOutlineSubtle)
            ) {
                Text(
                    text = userDisplayName?.split(" ")?.firstOrNull()?.take(10)?.uppercase() ?: "SRI LANKA",
                    style = MaterialTheme.typography.labelSmall,
                    color = AcousticTeal,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                )
            }
            IconButton(
                onClick = onSignOut,
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .testTag("btn_sign_out")
            ) {
                Icon(
                    imageVector = Icons.AutoMirrored.Outlined.Logout,
                    contentDescription = "Sign out",
                    tint = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        },
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = MaterialTheme.colorScheme.background,
            titleContentColor = MaterialTheme.colorScheme.onBackground
        )
    )
}

@Composable
private fun EchoEarthNavHost(
    currentUserId: String,
    navController: NavHostController,
    onNavigateTo: (EchoEarthDestination) -> Unit,
    modifier: Modifier = Modifier
) {
    NavHost(
        navController = navController,
        startDestination = EchoEarthDestination.DASHBOARD.route,
        enterTransition = { fadeIn(animationSpec = tween(220)) },
        exitTransition = { fadeOut(animationSpec = tween(180)) },
        modifier = modifier
    ) {
        composable(EchoEarthDestination.DASHBOARD.route) {
            DashboardScreen(
                currentUserId = currentUserId,
                onNavigateToMap = { onNavigateTo(EchoEarthDestination.LIVE_MAP) },
                onNavigateToSubmit = { onNavigateTo(EchoEarthDestination.SUBMIT_OBSERVATION) },
                onNavigateToMemory = { onNavigateTo(EchoEarthDestination.ENVIRONMENTAL_MEMORY) },
                onNavigateToEvidence = { onNavigateTo(EchoEarthDestination.EVIDENCE_CENTRE) }
            )
        }
        composable(EchoEarthDestination.LIVE_MAP.route) {
            LiveMapScreen(currentUserId = currentUserId)
        }
        composable(EchoEarthDestination.SUBMIT_OBSERVATION.route) {
            SubmitObservationScreen(
                currentUserId = currentUserId,
                onNavigateToMap = { onNavigateTo(EchoEarthDestination.LIVE_MAP) },
                onNavigateToEvidence = { onNavigateTo(EchoEarthDestination.EVIDENCE_CENTRE) }
            )
        }
        composable(EchoEarthDestination.ENVIRONMENTAL_MEMORY.route) {
            EnvironmentalMemoryScreen(currentUserId = currentUserId)
        }
        composable(EchoEarthDestination.EVIDENCE_CENTRE.route) {
            EvidenceCentreScreen(currentUserId = currentUserId)
        }
    }
}
