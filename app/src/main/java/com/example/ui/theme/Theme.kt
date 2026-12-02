package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val EchoEarthDarkColorScheme = darkColorScheme(
    primary = ForestEmerald,
    onPrimary = ObsidianCanvas,
    primaryContainer = DeepCanopyContainer,
    onPrimaryContainer = OnDeepCanopy,
    secondary = AcousticTeal,
    onSecondary = ObsidianCanvas,
    secondaryContainer = DeepLagoonContainer,
    onSecondaryContainer = OnDeepLagoon,
    tertiary = AmberReview,
    onTertiary = ObsidianCanvas,
    tertiaryContainer = AmberReviewContainer,
    onTertiaryContainer = AmberReview,
    error = SignalCoral,
    onError = ObsidianCanvas,
    errorContainer = SignalCoralContainer,
    onErrorContainer = SignalCoral,
    background = ObsidianCanvas,
    onBackground = MistWhite,
    surface = CharcoalSurface,
    onSurface = MistWhite,
    surfaceVariant = CharcoalSurfaceHigh,
    onSurfaceVariant = SageMuted,
    surfaceContainerLowest = ObsidianCanvas,
    surfaceContainerLow = CharcoalSurfaceLow,
    surfaceContainer = CharcoalSurfaceContainer,
    surfaceContainerHigh = CharcoalSurfaceHigh,
    surfaceContainerHighest = CharcoalSurfaceHighest,
    outline = CanopyOutline,
    outlineVariant = CanopyOutlineSubtle
)

val EchoEarthShapes = Shapes(
    extraSmall = RoundedCornerShape(6.dp),
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(28.dp)
)

@Composable
fun EchoEarthTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = EchoEarthDarkColorScheme,
        typography = EchoEarthTypography,
        shapes = EchoEarthShapes,
        content = content
    )
}
