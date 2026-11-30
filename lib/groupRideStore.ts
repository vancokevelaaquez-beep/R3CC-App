import { groupRides } from "@/lib/mockData";
import { GroupRide } from "@/lib/types";

let demoGroupRides = [...groupRides];

export function getDemoGroupRides() {
  return [...demoGroupRides];
}

export function addDemoGroupRide(ride: GroupRide) {
  demoGroupRides = [ride, ...demoGroupRides];
}
