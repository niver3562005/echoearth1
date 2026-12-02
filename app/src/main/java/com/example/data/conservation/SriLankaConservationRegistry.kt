package com.example.data.conservation

import com.example.data.memory.EnvironmentalMemoryEngine
import com.example.data.model.GeoCoordinate

data class ProtectedZone(
    val name: String,
    val designation: String,
    val coordinate: GeoCoordinate
)

data class ReserveProximity(
    val zone: ProtectedZone,
    val distanceKm: Double
)

object SriLankaConservationRegistry {

    val protectedZones = listOf(
        ProtectedZone(
            name = "Sinharaja Forest Reserve",
            designation = "UNESCO World Heritage Rainforest",
            coordinate = GeoCoordinate(6.4052, 80.4188, "Sinharaja Kudawa", "Ratnapura")
        ),
        ProtectedZone(
            name = "Muthurajawela Sanctuary",
            designation = "Coastal Peatland & Mangrove Corridor",
            coordinate = GeoCoordinate(7.0684, 79.8542, "Muthurajawela", "Gampaha")
        ),
        ProtectedZone(
            name = "Knuckles Conservation Forest",
            designation = "UNESCO Cloud Forest Biosphere",
            coordinate = GeoCoordinate(7.4621, 80.7850, "Knuckles Ridge", "Matale")
        ),
        ProtectedZone(
            name = "Bundala National Park",
            designation = "Ramsar Coastal Lagoon Wetland",
            coordinate = GeoCoordinate(6.1972, 81.2094, "Bundala", "Hambantota")
        ),
        ProtectedZone(
            name = "Horton Plains National Park",
            designation = "Montane Watershed Catchment",
            coordinate = GeoCoordinate(6.8096, 80.8024, "Horton Plains", "Nuwara Eliya")
        ),
        ProtectedZone(
            name = "Udawalawe Elephant Corridor",
            designation = "Dry-Zone Savanna & Reservoir Basin",
            coordinate = GeoCoordinate(6.4389, 80.8886, "Udawalawe", "Monaragala / Ratnapura")
        ),
        ProtectedZone(
            name = "Wilpattu Forest Complex",
            designation = "Villus Wetland & Dry Evergreen Forest",
            coordinate = GeoCoordinate(8.4567, 80.0253, "Wilpattu", "Anuradhapura / Puttalam")
        ),
        ProtectedZone(
            name = "Colombo Urban Canal Basin",
            designation = "Metropolitan Flood-Mitigation Wetland",
            coordinate = GeoCoordinate(6.9271, 79.8612, "Colombo Wetlands", "Colombo")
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
}
