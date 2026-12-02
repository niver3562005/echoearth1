package com.example.data.conservation

import com.example.data.memory.EnvironmentalMemoryEngine
import com.example.data.model.GeoCoordinate

data class ProtectedZone(
    val name: String,
    val designation: String,
    val coordinate: GeoCoordinate,
    val coreBufferKm: Double = 5.0,
    val peripheralBufferKm: Double = 10.0,
    val habitatSummary: String = "",
    val ecologicalSensitivities: List<String> = emptyList(),
    val reportingGuidance: String = ""
)

data class ReserveProximity(
    val zone: ProtectedZone,
    val distanceKm: Double
)

data class ConservationContext(
    val nearestReserve: ProtectedZone,
    val distanceKm: Double,
    val withinCoreBuffer: Boolean,
    val withinPeripheralBuffer: Boolean,
    val bufferClassification: String,
    val contextSummary: String,
    val advisoryDisclaimer: String
)

object SriLankaConservationRegistry {

    val protectedZones = listOf(
        ProtectedZone(
            name = "Sinharaja Forest Reserve",
            designation = "UNESCO World Heritage Rainforest",
            coordinate = GeoCoordinate(6.4052, 80.4188, "Sinharaja Kudawa", "Ratnapura"),
            habitatSummary = "Lowland wet evergreen rainforest with high canopy endemism and headwater streams.",
            ecologicalSensitivities = listOf("Canopy edge fragmentation", "Headwater stream siltation", "Mixed-species bird flock disturbance"),
            reportingGuidance = "Note whether road or agricultural activity lies outside the demarcated Kudawa buffer zone."
        ),
        ProtectedZone(
            name = "Muthurajawela Sanctuary",
            designation = "Coastal Peatland & Mangrove Corridor",
            coordinate = GeoCoordinate(7.0684, 79.8542, "Muthurajawela", "Gampaha"),
            habitatSummary = "Estuarine mangrove marshland buffering floodwater and sheltering wading bird guilds.",
            ecologicalSensitivities = listOf("Wetland drainage & infilling", "Mangrove edge clearing", "Water turbidity shifts"),
            reportingGuidance = "Record tide state and whether drainage channels connect to surrounding residential canals."
        ),
        ProtectedZone(
            name = "Knuckles Conservation Forest",
            designation = "UNESCO Cloud Forest Biosphere",
            coordinate = GeoCoordinate(7.4621, 80.7850, "Knuckles Ridge", "Matale"),
            habitatSummary = "Montane and sub-montane cloud forest feeding the Mahaweli tributary catchments.",
            ecologicalSensitivities = listOf("Slope erosion", "Understory cardamom/shrub clearing", "Watershed runoff"),
            reportingGuidance = "Specify trail aspect and weather fog/mist conditions affecting visual clarity."
        ),
        ProtectedZone(
            name = "Bundala National Park",
            designation = "Ramsar Coastal Lagoon Wetland",
            coordinate = GeoCoordinate(6.1972, 81.2094, "Bundala", "Hambantota"),
            habitatSummary = "Brackish coastal lagoons and thorn scrub supporting migratory waterbirds.",
            ecologicalSensitivities = listOf("Salinity and water-level swings", "Migratory bird foraging disturbance"),
            reportingGuidance = "Avoid approaching roosting flocks; document approximate distance and time of day."
        ),
        ProtectedZone(
            name = "Horton Plains National Park",
            designation = "Montane Watershed Catchment",
            coordinate = GeoCoordinate(6.8096, 80.8024, "Horton Plains", "Nuwara Eliya"),
            habitatSummary = "Upper montane grassland and cloud forest watershed above 2,000 m elevation.",
            ecologicalSensitivities = listOf("Frost-sensitive montane flora", "Stream clarity & trail erosion"),
            reportingGuidance = "Note mist density and trail perimeter markers when photographing landscape changes."
        ),
        ProtectedZone(
            name = "Udawalawe Elephant Corridor",
            designation = "Dry-Zone Savanna & Reservoir Basin",
            coordinate = GeoCoordinate(6.4389, 80.8886, "Udawalawe", "Monaragala / Ratnapura"),
            habitatSummary = "Grassland-scrub corridor linking dry-zone elephant seasonal foraging routes.",
            ecologicalSensitivities = listOf("Corridor obstruction", "Human-wildlife movement overlap", "Reservoir edge disturbance"),
            reportingGuidance = "Maintain safe observation distance and log approximate herd direction without pursuing wildlife."
        ),
        ProtectedZone(
            name = "Wilpattu Forest Complex",
            designation = "Villus Wetland & Dry Evergreen Forest",
            coordinate = GeoCoordinate(8.4567, 80.0253, "Wilpattu", "Anuradhapura / Puttalam"),
            habitatSummary = "Natural sand-rimmed villu lakes embedded in dry-zone monsoon forest.",
            ecologicalSensitivities = listOf("Dry-season villu shrinkage", "Perimeter acoustic disturbance"),
            reportingGuidance = "Distinguish boundary agricultural machinery from core forest perimeter observations."
        ),
        ProtectedZone(
            name = "Colombo Urban Canal Basin",
            designation = "Metropolitan Flood-Mitigation Wetland",
            coordinate = GeoCoordinate(6.9271, 79.8612, "Colombo Wetlands", "Colombo"),
            habitatSummary = "Ramsar-accredited urban wetland retention canals absorbing monsoon stormwater.",
            ecologicalSensitivities = listOf("Canal turbidity & blocked drainage", "Urban embankment dumping"),
            reportingGuidance = "Log recent rainfall context when reporting standing or turbid canal water."
        )
    )

    fun nearestReserve(location: GeoCoordinate): ReserveProximity {
        var bestZone = protectedZones.first()
        var bestDist = Double.MAX_VALUE
        for (zone in protectedZones) {
            val dist = EnvironmentalMemoryEngine.haversineDistanceKm(location, zone.coordinate)
            if (dist < bestDist) {
                bestDist = dist
                bestZone = zone
            }
        }
        val roundedKm = ((bestDist * 10.0).toInt() / 10.0)
        return ReserveProximity(zone = bestZone, distanceKm = roundedKm)
    }

    fun retrieveConservationContext(location: GeoCoordinate): ConservationContext {
        val proximity = nearestReserve(location)
        val zone = proximity.zone
        val dist = proximity.distanceKm
        val inCore = dist <= zone.coreBufferKm
        val inPeripheral = dist <= zone.peripheralBufferKm

        val bufferLabel = when {
            inCore -> "Within ${zone.coreBufferKm.toInt()} km core reference buffer"
            inPeripheral -> "Within ${zone.peripheralBufferKm.toInt()} km peripheral buffer"
            else -> "Outside ${zone.peripheralBufferKm.toInt()} km protected reserve buffer"
        }

        val summary = buildString {
            append("${zone.name} (${zone.designation}) is ~$dist km from these coordinates ($bufferLabel). ")
            if (zone.habitatSummary.isNotBlank()) append(zone.habitatSummary)
        }.trim()

        return ConservationContext(
            nearestReserve = zone,
            distanceKm = dist,
            withinCoreBuffer = inCore,
            withinPeripheralBuffer = inPeripheral,
            bufferClassification = bufferLabel,
            contextSummary = summary,
            advisoryDisclaimer = "Proximity to a protected zone provides ecological context only and does not confirm an incident occurred inside reserve boundaries."
        )
    }
}
