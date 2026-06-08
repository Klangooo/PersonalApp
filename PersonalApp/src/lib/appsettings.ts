import { Cr6ca_appsettingsService } from "@/generated/services/Cr6ca_appsettingsService";

export async function getSetting(key: string): Promise<string | null> {
  const res = await Cr6ca_appsettingsService.getAll({
    filter: `cr6ca_setting_key eq '${key}' and statecode eq 0`,
    select: ["cr6ca_appsettingid", "cr6ca_setting_key", "cr6ca_setting_value"],
  });
  if (res.success && res.data.length > 0) {
    return res.data[0].cr6ca_setting_value ?? null;
  }
  return null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const res = await Cr6ca_appsettingsService.getAll({
    filter: `cr6ca_setting_key eq '${key}' and statecode eq 0`,
    select: ["cr6ca_appsettingid", "cr6ca_setting_key"],
  });
  if (res.success && res.data.length > 0) {
    const id = res.data[0].cr6ca_appsettingid;
    await Cr6ca_appsettingsService.update(id, { cr6ca_setting_value: value });
  } else {
    await Cr6ca_appsettingsService.create({
      cr6ca_name: key,
      cr6ca_setting_key: key,
      cr6ca_setting_value: value,
    } as any);
  }
}
