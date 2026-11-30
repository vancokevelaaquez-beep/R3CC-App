import { useEffect, useMemo, useRef, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import type { ImagePickerAsset } from "expo-image-picker";
import { Image, Modal, ScrollView, StyleSheet, Text, View, Pressable, TextInput } from "react-native";
import { GroupRideCard } from "@/components/GroupRideCard";
import { PlaceAutocomplete } from "@/components/PlaceAutocomplete";
import { RoutePointPicker } from "@/components/RoutePointPicker";
import { colors, radii, spacing } from "@/constants/theme";
import { hasSupabaseConfig, supabase } from "@/lib/supabase";
import { notifyError, notifySuccess } from "@/lib/notifications";
import { GroupRide, LatLngPoint, PlaceSearchResult, Profile, RideRouteOption } from "@/lib/types";
import { groupRides as fallbackGroupRides } from "@/lib/mockData";
import { addDemoGroupRide } from "@/lib/groupRideStore";
import { getCyclingRouteOptions } from "@/lib/cyclingRoutes";

type AdminGroupRide = GroupRide & { rsvp_count?: number };
type ActivityLog = { id: string; message: string; created_at: string };

export default function AdminRideFeedScreen() {
  const [rides, setRides] = useState<AdminGroupRide[]>([]);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [members, setMembers] = useState<Pick<Profile, "id" | "full_name" | "email" | "role" | "status">[]>([]);
  const [formVisible, setFormVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [timePickerVisible, setTimePickerVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [banner, setBanner] = useState<ImagePickerAsset | null>(null);
  const [routeOptions, setRouteOptions] = useState<RideRouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [routeLoading, setRouteLoading] = useState(false);
  const routeRequestId = useRef(0);
  const [form, setForm] = useState({
    title: "",
    description: "",
    scheduled_date: "",
    scheduled_time: "07:00",
    meet_location: "",
    destination_location: "",
    distance_km: 0,
    route_coords: [] as LatLngPoint[],
    selectedMemberIds: [] as string[]
  });

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: firstWeekday + daysInMonth }, (_, index) => index < firstWeekday ? null : index - firstWeekday + 1);
  }, [calendarMonth]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    if (!hasSupabaseConfig) {
      setRides(fallbackGroupRides.map((ride) => ({ ...ride, rsvp_count: ride.rsvp_count ?? 0 })));
      setActivity([]);
      return;
    }

    setLoading(true);
    try {
      const [{ data: ridesData, error: ridesError }, { data: membersData, error: membersError }] = await Promise.all([
        supabase.from("group_rides").select("id,title,description,scheduled_at,distance_km,elevation_m,meet_location,destination_location,route_coords,banner_url,max_riders,created_at,group_ride_members(id)").order("scheduled_at", { ascending: false }),
        supabase.from("profiles").select("id,full_name,email,role,status").in("role", ["member"]).eq("status", "approved")
      ]);

      if (ridesError) {
        console.error("Failed to load group rides:", ridesError);
      } else if (ridesData) {
        setRides(
          ridesData.map((ride: any) => ({
            ...ride,
            rsvp_count: ride.group_ride_members?.length ?? 0
          }))
        );
      }

      if (membersError) {
        console.error("Failed to load members:", membersError);
      } else if (membersData) {
        setMembers(membersData);
      }

      const { data: activityData } = await supabase.from("admin_activity_logs").select("id,message,created_at").order("created_at", { ascending: false }).limit(6);
      if (activityData) setActivity(activityData);
    } finally {
      setLoading(false);
    }
  }

  const setField = (key: Exclude<keyof typeof form, "selectedMemberIds" | "route_coords">, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function chooseBanner() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        notifyError("Allow photo library access to choose a ride banner.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsEditing: true,
        aspect: [16, 7]
      });
      if (!result.canceled) setBanner(result.assets[0]);
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Unable to choose a ride banner.");
    }
  }

  function resetForm() {
    setForm({
      title: "",
      description: "",
      scheduled_date: "",
      scheduled_time: "07:00",
      meet_location: "",
      destination_location: "",
      distance_km: 0,
      route_coords: [],
      selectedMemberIds: []
    });
    setBanner(null);
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    routeRequestId.current += 1;
    setRouteLoading(false);
  }

  async function uploadBanner(userId: string) {
    if (!banner) return null;
    if (!hasSupabaseConfig) return banner.uri;

    const response = await fetch(banner.uri);
    if (!response.ok) throw new Error("Unable to read the selected banner image.");
    const extension = banner.mimeType?.split("/")[1] ?? "jpg";
    const path = `${userId}/${Date.now()}.${extension}`;
    const { error } = await supabase.storage
      .from("group-ride-banners")
      .upload(path, await response.arrayBuffer(), { contentType: banner.mimeType ?? "image/jpeg" });
    if (error) throw error;
    return supabase.storage.from("group-ride-banners").getPublicUrl(path).data.publicUrl;
  }

  async function findRouteOptions(start: LatLngPoint, destination: LatLngPoint) {
    const requestId = ++routeRequestId.current;
    setRouteLoading(true);
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    try {
      const options = await getCyclingRouteOptions(start, destination);
      if (requestId !== routeRequestId.current) return;
      if (!options.length) throw new Error("No cycling routes were found for those locations.");
      setRouteOptions(options);
      setForm((current) => ({
        ...current,
        route_coords: options[0].coords,
        distance_km: options[0].distance_km
      }));
    } catch (error) {
      if (requestId === routeRequestId.current) {
        notifyError(error instanceof Error ? error.message : "Unable to load cycling routes.");
      }
    } finally {
      if (requestId === routeRequestId.current) setRouteLoading(false);
    }
  }

  function changeLocationText(target: "start" | "destination", value: string) {
    routeRequestId.current += 1;
    setRouteLoading(false);
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    setForm((current) => ({
      ...current,
      [target === "start" ? "meet_location" : "destination_location"]: value,
      route_coords: target === "start" ? [] : current.route_coords.slice(0, 1),
      distance_km: 0
    }));
  }

  function selectLocation(target: "start" | "destination", place: PlaceSearchResult) {
    if (target === "destination" && !form.route_coords.length) {
      notifyError("Select a starting location before choosing a destination.");
      return;
    }

    const start = target === "start" ? place.point : form.route_coords[0];
    const destination = target === "destination"
      ? place.point
      : form.route_coords.length > 1 ? form.route_coords[form.route_coords.length - 1] : undefined;
    const field = target === "start" ? "meet_location" : "destination_location";
    setField(field, place.address);
    routeRequestId.current += 1;
    setRouteLoading(false);
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    setForm((current) => ({
      ...current,
      [field]: place.address,
      route_coords: start && destination ? [start, destination] : start ? [start] : [],
      distance_km: 0
    }));
    if (start && destination) void findRouteOptions(start, destination);
  }

  function changeRoutePins(route_coords: LatLngPoint[]) {
    routeRequestId.current += 1;
    setRouteLoading(false);
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    setForm((current) => ({ ...current, route_coords, distance_km: 0 }));
    if (route_coords.length === 2) {
      void findRouteOptions(route_coords[0], route_coords[1]);
    }
  }

  function selectRouteOption(index: number) {
    const option = routeOptions[index];
    if (!option) return;
    setSelectedRouteIndex(index);
    setForm((current) => ({ ...current, route_coords: option.coords, distance_km: option.distance_km }));
  }

  function selectDate(day: number) {
    const value = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
    setField("scheduled_date", value.toISOString().slice(0, 10));
    setDatePickerVisible(false);
  }

  const toggleMember = (id: string) => {
    setForm((current) => ({
      ...current,
      selectedMemberIds: current.selectedMemberIds.includes(id)
        ? current.selectedMemberIds.filter((memberId) => memberId !== id)
        : [...current.selectedMemberIds, id]
    }));
  };

  async function createRide() {
    if (!form.title.trim() || !form.scheduled_date || !form.scheduled_time || !form.meet_location.trim() || !form.destination_location.trim() || form.route_coords.length < 2) {
      notifyError("Add a title, schedule, start and destination names, and choose both locations.");
      return;
    }

    setSaving(true);
    try {
      if (!hasSupabaseConfig) {
        const ride: AdminGroupRide = {
          id: `demo-group-ride-${Date.now()}`,
          title: form.title,
          description: form.description,
          scheduled_at: new Date(`${form.scheduled_date}T${form.scheduled_time}:00`).toISOString(),
          distance_km: form.distance_km,
          meet_location: form.meet_location,
          destination_location: form.destination_location,
          route_coords: form.route_coords,
          banner_url: banner?.uri ?? null,
          rsvp_count: form.selectedMemberIds.length
        };
        addDemoGroupRide(ride);
        setRides((current) => [ride, ...current]);
        setActivity((current) => [{ id: `activity-${Date.now()}`, message: `Created official ride: ${ride.title}`, created_at: new Date().toISOString() }, ...current]);
        resetForm();
        setFormVisible(false);
        notifySuccess("Official ride created successfully.");
        return;
      }
      const sessionResponse = await supabase.auth.getSession();
      const userId = sessionResponse.data?.session?.user?.id;
      if (!userId) {
        throw new Error("Admin session is required to create rides.");
      }

      const scheduledAt = new Date(`${form.scheduled_date}T${form.scheduled_time}:00`).toISOString();
      const bannerUrl = await uploadBanner(userId);

      const { data: rideData, error: createError } = await supabase
        .from("group_rides")
        .insert([
          {
            title: form.title,
            description: form.description,
            scheduled_at: scheduledAt,
            distance_km: form.distance_km,
            meet_location: form.meet_location,
            destination_location: form.destination_location,
            route_coords: form.route_coords,
            banner_url: bannerUrl,
            created_by: userId
          }
        ])
        .select()
        .single();

      if (createError || !rideData) {
        throw createError ?? new Error("Failed to create ride.");
      }

      let memberAssignmentFailure: string | null = null;
      if (form.selectedMemberIds.length) {
        const membersRows = form.selectedMemberIds.map((memberId) => ({
          ride_id: rideData.id,
          user_id: memberId,
          status: "going"
        }));
        const { error: memberError } = await supabase.from("group_ride_members").insert(membersRows);
        if (memberError) {
          console.error("Failed to add selected members to official ride:", memberError);
          memberAssignmentFailure = memberError.message;
        }
      }

      let notificationFailure: string | null = null;
      const { data: recipients, error: recipientError } = await supabase
        .from("profiles")
        .select("id")
        .eq("role", "member")
        .eq("status", "approved");
      if (recipientError) {
        console.error("Failed to load official ride notification recipients:", recipientError);
        notificationFailure = recipientError.message;
      } else if (!recipients?.length) {
        notificationFailure = "No approved members were found to notify.";
      } else if (recipients?.length) {
        const notificationRows = recipients.map((recipient) => ({
          user_id: recipient.id,
          type: "group_ride" as const,
          message: `New official ride: ${rideData.title}`,
          data: { ride_id: rideData.id }
        }));
        const { error: notificationError } = await supabase.from("notifications").insert(notificationRows);
        if (notificationError) {
          console.error("Failed to notify members about official ride:", notificationError);
          notificationFailure = notificationError.message;
        }
      }

      const activityMessage = `Created official ride: ${rideData.title}`;
      const { data: activityData, error: activityError } = await supabase.from("admin_activity_logs").insert({ admin_id: userId, action: "official_ride_created", message: activityMessage, metadata: { ride_id: rideData.id } }).select("id,message,created_at").single();
      if (activityError) console.error("Failed to log official ride creation:", activityError);
      if (activityData) setActivity((current) => [activityData, ...current].slice(0, 6));

      setRides((current) => [{ ...rideData, rsvp_count: form.selectedMemberIds.length }, ...current]);
      resetForm();
      setFormVisible(false);
      if (notificationFailure || memberAssignmentFailure) {
        const failures = [
          notificationFailure ? `member notifications failed: ${notificationFailure}` : null,
          memberAssignmentFailure ? `selected member RSVPs failed: ${memberAssignmentFailure}` : null
        ].filter(Boolean).join("; ");
        notifyError(`Ride created, but ${failures}`);
      } else {
        notifySuccess("Official ride created and members have been notified.");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to create ride.";
      notifyError(message);
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Official Rides</Text>
        <Pressable style={styles.addButton} onPress={() => setFormVisible((current) => !current)}>
          <Text style={styles.addButtonText}>{formVisible ? "Cancel" : "Add Official Ride"}</Text>
        </Pressable>
      </View>
      {formVisible ? (
        <View style={styles.form}>
          <Text style={styles.label}>Title</Text>
          <TextInput style={styles.input} value={form.title} onChangeText={(value) => setField("title", value)} placeholder="Saturday Redline" placeholderTextColor={colors.dim} />
          <Text style={styles.label}>Description</Text>
          <TextInput style={[styles.input, styles.textarea]} value={form.description} onChangeText={(value) => setField("description", value)} placeholder="Official club ride with pace line." placeholderTextColor={colors.dim} multiline />
          <Text style={styles.label}>Date & Time</Text>
          <View style={styles.dateTimeRow}>
            <Pressable style={[styles.input, styles.pickerInput]} onPress={() => setDatePickerVisible(true)}><Text style={form.scheduled_date ? styles.pickerValue : styles.pickerPlaceholder}>{form.scheduled_date || "Choose date"}</Text></Pressable>
            <Pressable style={[styles.input, styles.pickerInput]} onPress={() => setTimePickerVisible(true)}><Text style={styles.pickerValue}>{form.scheduled_time}</Text></Pressable>
          </View>
          <Text style={styles.label}>Ride banner</Text>
          {banner ? <Image source={{ uri: banner.uri }} style={styles.bannerPreview} /> : null}
          <Pressable style={styles.secondaryButton} onPress={chooseBanner}>
            <Text style={styles.secondaryButtonText}>{banner ? "Change banner photo" : "Choose banner photo"}</Text>
          </Pressable>
          {banner ? <Pressable onPress={() => setBanner(null)}><Text style={styles.removeBanner}>Remove photo</Text></Pressable> : null}
          <Text style={styles.label}>Route pins</Text>
          <RoutePointPicker coords={form.route_coords} onChange={changeRoutePins} />
          {routeLoading ? <Text style={styles.routeStatus}>Finding cycling routes…</Text> : null}
          {routeOptions.length ? (
            <View style={styles.routeOptions}>
              <Text style={styles.label}>Suggested cycling routes</Text>
              {routeOptions.map((option, index) => (
                <Pressable
                  key={`${option.distance_km}-${index}`}
                  style={[styles.routeOption, selectedRouteIndex === index && styles.routeOptionSelected]}
                  onPress={() => selectRouteOption(index)}
                >
                  <View style={styles.routeOptionHeader}>
                    <Text style={styles.routeOptionTitle}>{index === 0 ? "Recommended" : `Alternative ${index}`}</Text>
                    <Text style={styles.routeOptionDistance}>{option.distance_km.toFixed(1)} km</Text>
                  </View>
                  <Text style={styles.routeOptionMeta}>About {Math.round(option.duration_sec / 60)} min by bike</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {form.route_coords.length ? (
            <Pressable onPress={() => setForm((current) => ({ ...current, route_coords: [] }))}>
              <Text style={styles.removeBanner}>Clear route pins</Text>
            </Pressable>
          ) : null}
          <Text style={styles.label}>Starting location</Text>
          <PlaceAutocomplete
            value={form.meet_location}
            placeholder="Shell Banilad"
            onChangeText={(value) => changeLocationText("start", value)}
            onSelect={(place) => selectLocation("start", place)}
          />
          <Text style={styles.label}>Destination</Text>
          <PlaceAutocomplete
            value={form.destination_location}
            placeholder="Search destination"
            onChangeText={(value) => changeLocationText("destination", value)}
            onSelect={(place) => selectLocation("destination", place)}
          />
          <Text style={styles.label}>Members to add</Text>
          <View style={styles.memberList}>
            {members.map((member) => (
              <Pressable key={member.id} style={[styles.memberChip, form.selectedMemberIds.includes(member.id) && styles.memberChipSelected]} onPress={() => toggleMember(member.id)}>
                <Text style={styles.memberText}>{member.full_name ?? member.email}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={[styles.saveButton, saving ? styles.saveButtonDisabled : null]} onPress={createRide} disabled={saving}>
            <Text style={styles.saveButtonText}>{saving ? "Saving…" : "Create Official Ride"}</Text>
          </Pressable>
        </View>
      ) : null}
      {loading ? <Text style={styles.loading}>Loading official rides…</Text> : null}
      {rides.map((ride) => (
        <GroupRideCard key={ride.id} ride={ride} />
      ))}
      <Modal visible={datePickerVisible} transparent animationType="fade" onRequestClose={() => setDatePickerVisible(false)}>
        <View style={styles.modalBackdrop}><View style={styles.pickerModal}>
          <View style={styles.monthHeader}><Pressable onPress={() => setCalendarMonth((date) => new Date(date.getFullYear(), date.getMonth() - 1, 1))}><Text style={styles.monthControl}>‹</Text></Pressable><Text style={styles.monthTitle}>{calendarMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Text><Pressable onPress={() => setCalendarMonth((date) => new Date(date.getFullYear(), date.getMonth() + 1, 1))}><Text style={styles.monthControl}>›</Text></Pressable></View>
          <View style={styles.weekdays}>{["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <Text key={`${day}-${index}`} style={styles.weekday}>{day}</Text>)}</View>
          <View style={styles.calendar}>{calendarDays.map((day, index) => day ? <Pressable key={day} style={[styles.day, form.scheduled_date === `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` && styles.selectedDay]} onPress={() => selectDate(day)}><Text style={styles.dayText}>{day}</Text></Pressable> : <View key={`blank-${index}`} style={styles.day} />)}</View>
          <Pressable onPress={() => setDatePickerVisible(false)}><Text style={styles.cancelText}>Cancel</Text></Pressable>
        </View></View>
      </Modal>
      <Modal visible={timePickerVisible} transparent animationType="fade" onRequestClose={() => setTimePickerVisible(false)}>
        <View style={styles.modalBackdrop}><View style={styles.pickerModal}>
          <Text style={styles.monthTitle}>Choose time</Text>
          <View style={styles.timeList}>{Array.from({ length: 48 }, (_, index) => { const hours = Math.floor(index / 4); const minutes = (index % 4) * 15; const time = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`; return <Pressable key={time} style={[styles.timeOption, form.scheduled_time === time && styles.selectedTime]} onPress={() => { setField("scheduled_time", time); setTimePickerVisible(false); }}><Text style={styles.dayText}>{time}</Text></Pressable>; })}</View>
          <Pressable onPress={() => setTimePickerVisible(false)}><Text style={styles.cancelText}>Cancel</Text></Pressable>
        </View></View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.xl, gap: spacing.lg, paddingBottom: 96 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: colors.text, fontSize: 30, fontWeight: "900" },
  addButton: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radii.md, backgroundColor: colors.primary },
  addButtonText: { color: colors.text, fontWeight: "900" },
  form: { gap: spacing.md, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  label: { color: colors.muted, fontWeight: "800" },
  input: { minHeight: 48, borderRadius: radii.sm, paddingHorizontal: spacing.md, color: colors.text, backgroundColor: colors.surfaceHigh, borderWidth: 1, borderColor: colors.border },
  textarea: { minHeight: 100, paddingTop: spacing.md, textAlignVertical: "top" },
  dateTimeRow: { flexDirection: "row", gap: spacing.sm },
  pickerInput: { flex: 1, justifyContent: "center" },
  routeStatus: { color: colors.muted, fontSize: 13, textAlign: "center" },
  routeOptions: { gap: spacing.sm },
  routeOption: { gap: 4, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.surfaceHigh, borderWidth: 1, borderColor: colors.border },
  routeOptionSelected: { borderColor: colors.primary },
  routeOptionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  routeOptionTitle: { color: colors.text, fontWeight: "900" },
  routeOptionDistance: { color: colors.primary, fontWeight: "900" },
  routeOptionMeta: { color: colors.muted, fontSize: 12 },
  pickerValue: { color: colors.text },
  pickerPlaceholder: { color: colors.dim },
  memberList: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  memberChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill, backgroundColor: colors.surfaceHigh },
  memberChipSelected: { backgroundColor: colors.primary },
  memberText: { color: colors.text },
  bannerPreview: { width: "100%", aspectRatio: 16 / 7, borderRadius: radii.md, backgroundColor: colors.surfaceHigh },
  secondaryButton: { alignItems: "center", padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.surfaceHigh },
  secondaryButtonText: { color: colors.text, fontWeight: "800" },
  removeBanner: { color: colors.warning, fontSize: 13, fontWeight: "800", textAlign: "center", paddingVertical: spacing.xs },
  saveButton: { alignItems: "center", padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.primary },
  saveButtonDisabled: { backgroundColor: colors.surface },
  saveButtonText: { color: colors.text, fontWeight: "900" },
  error: { color: colors.primary },
  success: { color: colors.primary, fontWeight: "900" },
  loading: { color: colors.muted }
  ,modalBackdrop: { flex: 1, justifyContent: "center", padding: spacing.lg, backgroundColor: "rgba(0,0,0,0.7)" },
  pickerModal: { gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.surface },
  monthHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  monthTitle: { color: colors.text, fontSize: 17, fontWeight: "900", textAlign: "center" },
  monthControl: { color: colors.primary, fontSize: 32, lineHeight: 34, paddingHorizontal: spacing.sm },
  weekdays: { flexDirection: "row" },
  weekday: { width: "14.285%", color: colors.muted, textAlign: "center", fontWeight: "800" },
  calendar: { flexDirection: "row", flexWrap: "wrap" },
  day: { width: "14.285%", aspectRatio: 1, alignItems: "center", justifyContent: "center", borderRadius: radii.pill },
  selectedDay: { backgroundColor: colors.primary },
  dayText: { color: colors.text, fontWeight: "800" },
  timeList: { flexDirection: "row", flexWrap: "wrap", maxHeight: 300 },
  timeOption: { width: "25%", alignItems: "center", paddingVertical: spacing.sm, borderRadius: radii.sm },
  selectedTime: { backgroundColor: colors.primary },
  cancelText: { color: colors.primary, fontWeight: "900", textAlign: "center", paddingTop: spacing.sm }
});
