import { ChargingStation } from "./chargingStationService";

export function generateFakeChargers(lat: number, lon: number): ChargingStation[] {
  return [
    {
      id: 1001,
      title: "Test Fast Charger",
      latitude: lat + 0.002,
      longitude: lon + 0.001,
      speedCategory: "DC Fast (Level 3)",
      addressLine1: "123 Test St",
      town: "Fake City",
      state: "GA",
      postcode: "30332",
      numberOfPoints: 2,
      operator: "MockCharge",
      usageCost: "Free",
      distanceFromUser: 0.15,
      connections: [{ type: "CCS", powerKW: 150, quantity: 2 }]
    },
    {
      id: 1002,
      title: "Test Level 2",
      latitude: lat - 0.002,
      longitude: lon - 0.001,
      speedCategory: "Level 2",
      addressLine1: "555 Charging Ln",
      town: "Fake City",
      state: "GA",
      postcode: "30332",
      numberOfPoints: 4,
      operator: "MockPower",
      usageCost: "$0.12/kWh",
      distanceFromUser: 0.25,
      connections: [{ type: "J1772", powerKW: 7, quantity: 4 }]
    },
    {
      id: 1003,
      title: "Test Slow Charger",
      latitude: lat + 0.001,
      longitude: lon - 0.002,
      speedCategory: "Level 1",
      addressLine1: "789 Outlet Ave",
      town: "Fake City",
      state: "GA",
      postcode: "30332",
      numberOfPoints: 1,
      operator: "MockEnergy",
      usageCost: "Free",
      distanceFromUser: 0.1,
      connections: [{ type: "NEMA 5-15", powerKW: 1.4, quantity: 1 }]
    }
  ];
}
