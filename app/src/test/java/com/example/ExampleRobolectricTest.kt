package com.example

import android.content.Context
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.test.core.app.ApplicationProvider
import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.EvidenceModality
import com.example.data.model.GeoCoordinate
import com.example.data.model.ObservationCategory
import com.example.data.model.ReviewStatus
import com.example.ui.components.ObservationCard
import com.example.ui.components.ObservationDetailSheet
import com.example.ui.screens.auth.AuthScreen
import com.example.ui.theme.EchoEarthTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ExampleRobolectricTest {

    @get:Rule
    val composeTestRule = createComposeRule()

    private fun sampleObservation(status: ReviewStatus = ReviewStatus.PENDING_HUMAN_REVIEW) =
        EnvironmentalObservation(
            id = "OBS-TEST-101",
            title = "Chainsaw acoustics near Sinharaja buffer",
            description = "Intermittent chainsaw harmonics recorded 400m inside buffer zone.",
            languageCode = "SI",
            category = ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY,
            confidencePercent = 78,
            evidenceModalities = listOf(EvidenceModality.AUDIO, EvidenceModality.GPS),
            evidenceSummary = "Mechanical saw acoustic signature at 1.2 kHz.",
            potentialConcern = "Possible tree-felling machinery near protected corridor.",
            limitations = "AI hypothesis only; ground verification required.",
            suggestedNextStep = "Assign local ranger for verification.",
            location = GeoCoordinate(6.4021, 80.4182, "Sinharaja Buffer North", "Ratnapura"),
            observedAtLabel = "Today · 09:15",
            dayBucketIndex = 6,
            reviewStatus = status,
            dataOrigin = DataOrigin.LIVE_GEMINI
        )

    @Test
    fun `read EchoEarth app name from context`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val appName = context.getString(R.string.app_name)
        assertEquals("EchoEarth", appName)
    }

    @Test
    fun `observation card displays origin badge and triggers click`() {
        var clicked = false
        val obs = sampleObservation()
        composeTestRule.setContent {
            EchoEarthTheme {
                ObservationCard(
                    observation = obs,
                    onClick = { clicked = true }
                )
            }
        }
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("LIVE GEMINI").assertIsDisplayed()
        composeTestRule.onNodeWithText("Chainsaw acoustics near Sinharaja buffer").assertIsDisplayed()
        composeTestRule.onNodeWithTag("observation_card_OBS-TEST-101").performClick()
        assertEquals(true, clicked)
    }

    @Test
    fun `observation detail sheet enforces human review action callback`() {
        var updatedStatus: ReviewStatus? = null
        val obs = sampleObservation(ReviewStatus.PENDING_HUMAN_REVIEW)
        composeTestRule.setContent {
            EchoEarthTheme {
                ObservationDetailSheet(
                    observation = obs,
                    onDismiss = {},
                    onUpdateReviewStatus = { _, newStatus, _ -> updatedStatus = newStatus }
                )
            }
        }
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("btn_human_verify").performScrollTo().performClick()
        composeTestRule.waitForIdle()
        assertEquals(ReviewStatus.HUMAN_VERIFIED, updatedStatus)
    }

    @Test
    fun `verified firestore observation locks review workflow controls`() {
        val obs = sampleObservation(ReviewStatus.HUMAN_VERIFIED)
        composeTestRule.setContent {
            EchoEarthTheme {
                ObservationDetailSheet(
                    observation = obs,
                    onDismiss = {},
                    onUpdateReviewStatus = { _, _, _ -> }
                )
            }
        }
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("btn_human_verify").assertDoesNotExist()
        composeTestRule.onNodeWithText(
            "Verified Record Locked: This observation has completed human verification and is immutable."
        ).performScrollTo().assertIsDisplayed()
    }

    @Test
    fun `auth screen displays Google Sign-In button`() {
        composeTestRule.setContent {
            EchoEarthTheme {
                AuthScreen(onAuthSuccess = {})
            }
        }
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("google_sign_in_button").performScrollTo().assertIsDisplayed()
        composeTestRule.onNodeWithText("Sign in with Google").assertIsDisplayed()
    }
}
