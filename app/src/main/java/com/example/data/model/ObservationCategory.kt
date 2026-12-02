package com.example.data.model

import androidx.compose.ui.graphics.Color
import com.example.ui.theme.AcousticTeal
import com.example.ui.theme.AmberReview
import com.example.ui.theme.ForestEmerald
import com.example.ui.theme.SignalCoral
import com.example.ui.theme.SignalSky
import com.example.ui.theme.SignalViolet

enum class ObservationCategory(
    val wireKey: String,
    val displayName: String,
    val shortLabel: String,
    val accentColor: Color
) {
    POSSIBLE_CONSTRUCTION_MACHINERY(
        wireKey = "possible_construction_machinery",
        displayName = "Possible Construction Machinery",
        shortLabel = "Machinery",
        accentColor = SignalCoral
    ),
    POSSIBLE_VEGETATION_DISTURBANCE(
        wireKey = "possible_vegetation_disturbance",
        displayName = "Possible Vegetation Disturbance",
        shortLabel = "Vegetation",
        accentColor = AmberReview
    ),
    WILDLIFE_BIRD_OBSERVATION(
        wireKey = "wildlife_bird_observation",
        displayName = "Wildlife & Bird Observation",
        shortLabel = "Wildlife",
        accentColor = ForestEmerald
    ),
    UNUSUAL_ENVIRONMENTAL_NOISE(
        wireKey = "unusual_environmental_noise",
        displayName = "Unusual Environmental Noise",
        shortLabel = "Acoustic",
        accentColor = AcousticTeal
    ),
    OTHER_ENVIRONMENTAL_OBSERVATION(
        wireKey = "other_environmental_observation",
        displayName = "Other Environmental Observation",
        shortLabel = "Other",
        accentColor = SignalViolet
    )
}
