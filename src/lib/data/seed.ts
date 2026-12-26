import type {
  Assignment,
  Brand,
  BrandProcess,
  CoverLineData,
  Employee,
  Holiday,
  Leave,
  Pod,
  Unavailability,
  Weekday,
} from "./types";

const ALL_DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const NO_SUNDAY: Weekday[] = [1, 2, 3, 4, 5, 6];
const STD_SKILLS = ["CS", "ACC", "Retention", "NDR"];

export function createSeedData(): CoverLineData {
  const pods: Pod[] = [
    { id: "pod-northstar", name: "Northstar", lead_id: "emp-01" },
    { id: "pod-meridian", name: "Meridian", lead_id: "emp-09" },
    { id: "pod-solstice", name: "Solstice", lead_id: "emp-17" },
    { id: "pod-harbor", name: "Harbor", lead_id: "emp-25" },
  ];

  const employees: Employee[] = [
    // Pod A: Northstar (8 employees)
    {
      id: "emp-01",
      name: "Asha Menon",
      pod_id: "pod-northstar",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
    {
      id: "emp-02",
      name: "Dev Patel",
      pod_id: "pod-northstar",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [2],
      active: true,
    },
    {
      id: "emp-03",
      name: "Priya Iyer",
      pod_id: "pod-northstar",
      skills: [...STD_SKILLS, "Tamil CS"],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
    {
      id: "emp-04",
      name: "Kabir Sharma",
      pod_id: "pod-northstar",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [3],
      active: true,
    },
    {
      id: "emp-05",
      name: "Neha Kulkarni",
      pod_id: "pod-northstar",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [1],
      active: true,
    },
    {
      id: "emp-06",
      name: "Arjun Nair",
      pod_id: "pod-northstar",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [4],
      active: true,
    },
    {
      id: "emp-07",
      name: "Maya Rao",
      pod_id: "pod-northstar",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [6],
      active: true,
    },
    {
      id: "emp-08",
      name: "Karthik Subramanian",
      pod_id: "pod-northstar",
      skills: ["Tamil CS", "CS"],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },

    // Pod B: Meridian (8 employees)
    {
      id: "emp-09",
      name: "Vikram Rao",
      pod_id: "pod-meridian",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
    {
      id: "emp-10",
      name: "Sneha Joshi",
      pod_id: "pod-meridian",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [3],
      active: true,
    },
    {
      id: "emp-11",
      name: "Raghav Verma",
      pod_id: "pod-meridian",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
    {
      id: "emp-12",
      name: "Ananya Das",
      pod_id: "pod-meridian",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [2],
      active: true,
    },
    {
      id: "emp-13",
      name: "Siddharth Sen",
      pod_id: "pod-meridian",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [5],
      active: true,
    },
    {
      id: "emp-14",
      name: "Pooja Malhotra",
      pod_id: "pod-meridian",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [1],
      active: true,
    },
    {
      id: "emp-15",
      name: "Harsh Agarwal",
      pod_id: "pod-meridian",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [4],
      active: true,
    },
    {
      id: "emp-16",
      name: "Divya Krishnan",
      pod_id: "pod-meridian",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [6],
      active: true,
    },

    // Pod C: Solstice (8 employees)
    {
      id: "emp-17",
      name: "Meera Nair",
      pod_id: "pod-solstice",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
    {
      id: "emp-18",
      name: "Nikhil Bhat",
      pod_id: "pod-solstice",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
    {
      id: "emp-19",
      name: "Riya Kapoor",
      pod_id: "pod-solstice",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [2],
      active: true,
    },
    {
      id: "emp-20",
      name: "Aditya Roy",
      pod_id: "pod-solstice",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [4],
      active: true,
    },
    {
      id: "emp-21",
      name: "Tanvi Desai",
      pod_id: "pod-solstice",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
    {
      id: "emp-22",
      name: "Pranav Ghosh",
      pod_id: "pod-solstice",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [3],
      active: true,
    },
    {
      id: "emp-23",
      name: "Shruti Menon",
      pod_id: "pod-solstice",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [1],
      active: true,
    },
    {
      id: "emp-24",
      name: "Varun Saxena",
      pod_id: "pod-solstice",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [5],
      active: true,
    },

    // Pod D: Harbor (8 employees)
    {
      id: "emp-25",
      name: "Rohan Kulkarni",
      pod_id: "pod-harbor",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
    {
      id: "emp-26",
      name: "Ishita Bansal",
      pod_id: "pod-harbor",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [3],
      active: true,
    },
    {
      id: "emp-27",
      name: "Kunal Mehta",
      pod_id: "pod-harbor",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
    {
      id: "emp-28",
      name: "Nisha Reddy",
      pod_id: "pod-harbor",
      skills: [...STD_SKILLS],
      shift_start: "09:00",
      shift_end: "18:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [2],
      active: true,
    },
    {
      id: "emp-29",
      name: "Aarav Pillai",
      pod_id: "pod-harbor",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [1],
      active: true,
    },
    {
      id: "emp-30",
      name: "Kavya Shetty",
      pod_id: "pod-harbor",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [4],
      active: true,
    },
    {
      id: "emp-31",
      name: "Manav Jain",
      pod_id: "pod-harbor",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
    {
      id: "emp-32",
      name: "Simran Kaur",
      pod_id: "pod-harbor",
      skills: [...STD_SKILLS],
      shift_start: "13:00",
      shift_end: "22:00",
      daily_capacity_hours: 8,
      offs_per_week: 1,
      preferred_off_days: [0],
      active: true,
    },
  ];

  const brands: Brand[] = [
    // Pod A (Northstar): 5 single + 1 shared (3 people)
    {
      id: "brand-kettle-kin",
      name: "Kettle & Kin",
      pod_id: "pod-northstar",
      handover_notes:
        "Prioritise refund requests over ₹2,000 for manual review. Check Gorgias VIP tag before escalating shipping delays.",
      client_contact: "rhea@kettleandkin.in",
    },
    {
      id: "brand-loom-theory",
      name: "Loom Theory",
      pod_id: "pod-northstar",
      handover_notes:
        "Size-exchange policy allows 14 days from delivery. COD confirmation calls run before 16:00.",
      client_contact: "ops@loomtheory.co",
    },
    {
      id: "brand-nori-naturals",
      name: "Nori Naturals",
      pod_id: "pod-northstar",
      handover_notes:
        "Allergy questions must use the approved ingredient FAQ sheet. Escalate damaged jars with photo proof.",
      client_contact: "care@norinaturals.in",
    },
    {
      id: "brand-salt-cedar",
      name: "Salt & Cedar",
      pod_id: "pod-northstar",
      handover_notes:
        "Gift note edits are locked once AWB is generated. Abandoned cart WhatsApp template v3 is active.",
      client_contact: "hello@saltandcedar.in",
    },
    {
      id: "brand-kaveri-craft",
      name: "Kaveri Craft",
      pod_id: "pod-northstar",
      handover_notes:
        "Tamil-language phone and WhatsApp queue only. Priya Iyer is the trained backup for normal days; both Karthik and Priya are on leave on 26 Jan.",
      client_contact: "support@kavericraft.in",
    },
    {
      id: "brand-terracotta-home",
      name: "Terracotta Home",
      pod_id: "pod-northstar",
      handover_notes:
        "Shared evening brand. CS requires 2 people on duty for peak delivery window. Fragile claims go to Delhivery portal.",
      client_contact: "cx@terracottahome.in",
    },

    // Pod B (Meridian): 5 single + 1 shared (3 people)
    {
      id: "brand-amber-oak",
      name: "Amber & Oak",
      pod_id: "pod-meridian",
      handover_notes:
        "Candle melt replacements need batch number. Subscription pause requests can be processed directly in Recharge.",
      client_contact: "team@amberandoak.in",
    },
    {
      id: "brand-velvet-roost",
      name: "Velvet Roost",
      pod_id: "pod-meridian",
      handover_notes:
        "Bedding bundle discounts cannot stack with welcome codes. NDR re-attempt limit is 2 tries.",
      client_contact: "ops@velvetroost.in",
    },
    {
      id: "brand-copper-trail",
      name: "Copper Trail",
      pod_id: "pod-meridian",
      handover_notes:
        "Warranty claims on insulated flasks require order ID and lid photo.",
      client_contact: "care@coppertrail.in",
    },
    {
      id: "brand-moss-botanics",
      name: "Moss Botanics",
      pod_id: "pod-meridian",
      handover_notes:
        "Skincare routine advice uses the derm sheet. Copper Trail owner (Raghav) is the trained backup.",
      client_contact: "cx@mossbotanics.in",
    },
    {
      id: "brand-fable-goods",
      name: "Fable Goods",
      pod_id: "pod-meridian",
      handover_notes:
        "Evening shift account. Personalized monogram orders cannot be cancelled after 2 hours.",
      client_contact: "hello@fablegoods.in",
    },
    {
      id: "brand-bramble-studio",
      name: "Bramble Studio",
      pod_id: "pod-meridian",
      handover_notes:
        "Shared evening brand. CS needs 2 agents on duty. Check Shopify hold tags before calling NDR customers.",
      client_contact: "support@bramblestudio.in",
    },

    // Pod C (Solstice): 6 single + 1 shared (2 people)
    {
      id: "brand-saffron-mill",
      name: "Saffron Mill",
      pod_id: "pod-solstice",
      handover_notes:
        "Spice tin freshness complaints get instant replacement under ₹1,000. Bulk corporate leads go to Slack #b2b.",
      client_contact: "orders@saffronmill.in",
    },
    {
      id: "brand-cinder-clay",
      name: "Cinder & Clay",
      pod_id: "pod-solstice",
      handover_notes:
        "Hand-thrown ceramics ship Mon–Sat. Do not promise exact glaze matching on reorders.",
      client_contact: "studio@cinderandclay.in",
    },
    {
      id: "brand-pebble-pantry",
      name: "Pebble Pantry",
      pod_id: "pod-solstice",
      handover_notes:
        "Short-dated snack boxes require refund-only, never re-ship.",
      client_contact: "care@pebblepantry.in",
    },
    {
      id: "brand-drift-linen",
      name: "Drift Linen",
      pod_id: "pod-solstice",
      handover_notes:
        "Custom curtain lengths are final sale. Share wash-care PDF on first-time buyer tickets.",
      client_contact: "hello@driftlinen.in",
    },
    {
      id: "brand-mallow-kids",
      name: "Mallow Kids",
      pod_id: "pod-solstice",
      handover_notes:
        "Intentional no-backup example: no backup trained yet. Escalate any safety concern to founder immediately.",
      client_contact: "help@mallowkids.in",
    },
    {
      id: "brand-hearth-co",
      name: "Hearth & Co",
      pod_id: "pod-solstice",
      handover_notes:
        "Cast iron seasoning guide link is pinned in Zendesk macros.",
      client_contact: "cx@hearthandco.in",
    },
    {
      id: "brand-opal-skincare",
      name: "Opal Skincare",
      pod_id: "pod-solstice",
      handover_notes:
        "Shared 2-person evening brand. Split between CS/ACC and Retention/NDR.",
      client_contact: "care@opalskincare.in",
    },

    // Pod D (Harbor): 4 single + 2 shared (2 people each)
    {
      id: "brand-indigo-loom",
      name: "Indigo Loom",
      pod_id: "pod-harbor",
      handover_notes:
        "Natural indigo dye transfer note is included in every exchange confirmation.",
      client_contact: "ops@indigoloom.in",
    },
    {
      id: "brand-tide-salt",
      name: "Tide & Salt",
      pod_id: "pod-harbor",
      handover_notes:
        "Resortwear express orders cut off at 14:00 IST.",
      client_contact: "hello@tideandsalt.in",
    },
    {
      id: "brand-juniper-pets",
      name: "Juniper Pets",
      pod_id: "pod-harbor",
      handover_notes:
        "Verify pet weight before approving harness size swap.",
      client_contact: "care@juniperpets.in",
    },
    {
      id: "brand-quill-paper",
      name: "Quill Paper",
      pod_id: "pod-harbor",
      handover_notes:
        "Planner restock dates live in the Notion launch tracker. Juniper Pets owner (Kunal) is the trained backup.",
      client_contact: "desk@quillpaper.in",
    },
    {
      id: "brand-verbena-tea",
      name: "Verbena Tea",
      pod_id: "pod-harbor",
      handover_notes:
        "Shared 2-person evening brand. Loose-leaf tins can be swapped if unopened.",
      client_contact: "tea@verbenatea.in",
    },
    {
      id: "brand-solace-audio",
      name: "Solace Audio",
      pod_id: "pod-harbor",
      handover_notes:
        "Shared 2-person evening brand. Firmware reset link is step 1 before RMA.",
      client_contact: "support@solaceaudio.in",
    },
  ];

  const brand_processes: BrandProcess[] = [];
  const assignments: Assignment[] = [];

  let bpCounter = 1;
  let asgCounter = 1;

  function addProcess(
    brandId: string,
    process: string,
    working_weekdays: Weekday[],
    works_public_holidays: boolean,
    window_start: string,
    window_end: string,
    min_staff: number,
    effort_hours_per_person: number,
    primaries: string[],
    backups: string[] = []
  ) {
    const bpId = `bp-${String(bpCounter++).padStart(3, "0")}`;
    brand_processes.push({
      id: bpId,
      brand_id: brandId,
      process,
      working_weekdays,
      works_public_holidays,
      window_start,
      window_end,
      min_staff,
      effort_hours_per_person,
    });
    for (const empId of primaries) {
      assignments.push({
        id: `asg-${String(asgCounter++).padStart(3, "0")}`,
        employee_id: empId,
        brand_process_id: bpId,
        role: "primary",
        priority: 1,
      });
    }
    backups.forEach((empId, idx) => {
      assignments.push({
        id: `asg-${String(asgCounter++).padStart(3, "0")}`,
        employee_id: empId,
        brand_process_id: bpId,
        role: "backup",
        priority: idx + 1,
      });
    });
  }

  // --- Pod A: Northstar ---
  // Each owner's own brand totals at most 4.0h of their 8.0h capacity, leaving room to cover a paired brand.
  // 1. Kettle & Kin (DEMO CHANGE: all 4 processes, 365 days, emp-01 owner, emp-02 backup) — 4.0h total
  addProcess("brand-kettle-kin", "CS", ALL_DAYS, true, "09:00", "18:00", 1, 1.5, ["emp-01"], ["emp-02"]);
  addProcess("brand-kettle-kin", "ACC", ALL_DAYS, true, "09:00", "18:00", 1, 1.0, ["emp-01"], ["emp-02"]);
  addProcess("brand-kettle-kin", "Retention", ALL_DAYS, true, "09:00", "18:00", 1, 0.75, ["emp-01"], ["emp-02"]);
  addProcess("brand-kettle-kin", "NDR", ALL_DAYS, true, "09:00", "18:00", 1, 0.75, ["emp-01"], ["emp-02"]);

  // 2. Loom Theory (emp-02, daily except holidays, backup emp-01) — 3.5h total
  addProcess("brand-loom-theory", "CS", ALL_DAYS, false, "09:00", "18:00", 1, 1.5, ["emp-02"], ["emp-01"]);
  addProcess("brand-loom-theory", "ACC", ALL_DAYS, false, "09:00", "18:00", 1, 1.0, ["emp-02"], ["emp-01"]);
  addProcess("brand-loom-theory", "NDR", ALL_DAYS, false, "09:00", "18:00", 1, 1.0, ["emp-02"], ["emp-01"]);

  // 3. Nori Naturals (emp-03, no Sundays or holidays, backup emp-04) — 4.0h total
  addProcess("brand-nori-naturals", "CS", NO_SUNDAY, false, "09:00", "18:00", 1, 1.5, ["emp-03"], ["emp-04"]);
  addProcess("brand-nori-naturals", "Retention", NO_SUNDAY, false, "09:00", "18:00", 1, 1.5, ["emp-03"], ["emp-04"]);
  addProcess("brand-nori-naturals", "NDR", NO_SUNDAY, false, "09:00", "18:00", 1, 1.0, ["emp-03"], ["emp-04"]);

  // 4. Salt & Cedar (emp-04, daily except holidays, backup emp-03) — 3.5h total
  addProcess("brand-salt-cedar", "CS", ALL_DAYS, false, "09:00", "18:00", 1, 2.0, ["emp-04"], ["emp-03"]);
  addProcess("brand-salt-cedar", "ACC", ALL_DAYS, false, "09:00", "18:00", 1, 1.5, ["emp-04"], ["emp-03"]);

  // 5. Kaveri Craft (PLANTED UNSOLVABLE CASE on 26 Jan: Tamil CS, all 365 days, emp-08 owner, emp-03 trained backup)
  // Both emp-08 and emp-03 have approved leave on 26 Jan so only 26 Jan is unsolvable.
  addProcess("brand-kaveri-craft", "Tamil CS", ALL_DAYS, true, "09:00", "18:00", 1, 3.0, ["emp-08"], ["emp-03"]);

  // 6. Terracotta Home (shared 3: emp-05, emp-06, emp-07, evening shift, CS min_staff 2)
  addProcess("brand-terracotta-home", "CS", ALL_DAYS, true, "13:00", "22:00", 2, 2.0, ["emp-05", "emp-06"], ["emp-07"]);
  addProcess("brand-terracotta-home", "ACC", ALL_DAYS, true, "13:00", "22:00", 1, 1.5, ["emp-05"], ["emp-07"]);
  addProcess("brand-terracotta-home", "Retention", ALL_DAYS, true, "13:00", "22:00", 1, 1.5, ["emp-06"], ["emp-05"]);
  addProcess("brand-terracotta-home", "NDR", ALL_DAYS, true, "13:00", "22:00", 1, 1.5, ["emp-07"], ["emp-06"]);

  // --- Pod B: Meridian ---
  // 7. Amber & Oak (emp-09, all 365 days, backup emp-10) — 4.0h total
  addProcess("brand-amber-oak", "CS", ALL_DAYS, true, "09:00", "18:00", 1, 1.5, ["emp-09"], ["emp-10"]);
  addProcess("brand-amber-oak", "ACC", ALL_DAYS, true, "09:00", "18:00", 1, 1.0, ["emp-09"], ["emp-10"]);
  addProcess("brand-amber-oak", "Retention", ALL_DAYS, true, "09:00", "18:00", 1, 0.75, ["emp-09"], ["emp-10"]);
  addProcess("brand-amber-oak", "NDR", ALL_DAYS, true, "09:00", "18:00", 1, 0.75, ["emp-09"], ["emp-10"]);

  // 8. Velvet Roost (emp-10, daily except holidays, backup emp-09) — 3.5h total
  addProcess("brand-velvet-roost", "CS", ALL_DAYS, false, "09:00", "18:00", 1, 1.5, ["emp-10"], ["emp-09"]);
  addProcess("brand-velvet-roost", "ACC", ALL_DAYS, false, "09:00", "18:00", 1, 1.0, ["emp-10"], ["emp-09"]);
  addProcess("brand-velvet-roost", "NDR", ALL_DAYS, false, "09:00", "18:00", 1, 1.0, ["emp-10"], ["emp-09"]);

  // 9. Copper Trail (emp-11, no Sundays or holidays, backup emp-12) — 3.5h total
  addProcess("brand-copper-trail", "CS", NO_SUNDAY, false, "09:00", "18:00", 1, 2.0, ["emp-11"], ["emp-12"]);
  addProcess("brand-copper-trail", "Retention", NO_SUNDAY, false, "09:00", "18:00", 1, 1.5, ["emp-11"], ["emp-12"]);

  // 10. Moss Botanics (emp-12, all 365 days, backup emp-11) — 4.0h total
  addProcess("brand-moss-botanics", "CS", ALL_DAYS, true, "09:00", "18:00", 1, 1.5, ["emp-12"], ["emp-11"]);
  addProcess("brand-moss-botanics", "ACC", ALL_DAYS, true, "09:00", "18:00", 1, 1.5, ["emp-12"], ["emp-11"]);
  addProcess("brand-moss-botanics", "NDR", ALL_DAYS, true, "09:00", "18:00", 1, 1.0, ["emp-12"], ["emp-11"]);

  // 11. Fable Goods (emp-13, daily except holidays, evening, backup emp-14) — 3.5h total
  addProcess("brand-fable-goods", "CS", ALL_DAYS, false, "13:00", "22:00", 1, 2.0, ["emp-13"], ["emp-14"]);
  addProcess("brand-fable-goods", "Retention", ALL_DAYS, false, "13:00", "22:00", 1, 1.5, ["emp-13"], ["emp-14"]);

  // 12. Bramble Studio (shared 3: emp-14, emp-15, emp-16, evening, CS min_staff 2)
  addProcess("brand-bramble-studio", "CS", ALL_DAYS, false, "13:00", "22:00", 2, 2.0, ["emp-14", "emp-15"], ["emp-16"]);
  addProcess("brand-bramble-studio", "ACC", ALL_DAYS, false, "13:00", "22:00", 1, 1.5, ["emp-15"], ["emp-14"]);
  addProcess("brand-bramble-studio", "Retention", ALL_DAYS, false, "13:00", "22:00", 1, 1.5, ["emp-16"], ["emp-15"]);
  addProcess("brand-bramble-studio", "NDR", ALL_DAYS, false, "13:00", "22:00", 1, 1.5, ["emp-16"], ["emp-14"]);

  // --- Pod C: Solstice ---
  // 13. Saffron Mill (emp-17, all 365 days, backup emp-18) — 4.0h total
  addProcess("brand-saffron-mill", "CS", ALL_DAYS, true, "09:00", "18:00", 1, 1.5, ["emp-17"], ["emp-18"]);
  addProcess("brand-saffron-mill", "ACC", ALL_DAYS, true, "09:00", "18:00", 1, 1.0, ["emp-17"], ["emp-18"]);
  addProcess("brand-saffron-mill", "Retention", ALL_DAYS, true, "09:00", "18:00", 1, 0.75, ["emp-17"], ["emp-18"]);
  addProcess("brand-saffron-mill", "NDR", ALL_DAYS, true, "09:00", "18:00", 1, 0.75, ["emp-17"], ["emp-18"]);

  // 14. Cinder & Clay (emp-18, no Sundays or holidays, backup emp-17) — 3.5h total
  addProcess("brand-cinder-clay", "CS", NO_SUNDAY, false, "09:00", "18:00", 1, 1.5, ["emp-18"], ["emp-17"]);
  addProcess("brand-cinder-clay", "ACC", NO_SUNDAY, false, "09:00", "18:00", 1, 1.0, ["emp-18"], ["emp-17"]);
  addProcess("brand-cinder-clay", "NDR", NO_SUNDAY, false, "09:00", "18:00", 1, 1.0, ["emp-18"], ["emp-17"]);

  // 15. Pebble Pantry (emp-19, daily except holidays, backup emp-20) — 3.5h total
  addProcess("brand-pebble-pantry", "CS", ALL_DAYS, false, "09:00", "18:00", 1, 2.0, ["emp-19"], ["emp-20"]);
  addProcess("brand-pebble-pantry", "Retention", ALL_DAYS, false, "09:00", "18:00", 1, 1.5, ["emp-19"], ["emp-20"]);

  // 16. Drift Linen (emp-20, all 365 days, backup emp-19) — 3.5h total
  addProcess("brand-drift-linen", "CS", ALL_DAYS, true, "09:00", "18:00", 1, 2.0, ["emp-20"], ["emp-19"]);
  addProcess("brand-drift-linen", "ACC", ALL_DAYS, true, "09:00", "18:00", 1, 1.5, ["emp-20"], ["emp-19"]);

  // 17. Mallow Kids (emp-21, no Sundays or holidays, evening, INTENTIONAL NO-BACKUP EXAMPLE) — 3.5h total
  addProcess("brand-mallow-kids", "CS", NO_SUNDAY, false, "13:00", "22:00", 1, 2.0, ["emp-21"], []);
  addProcess("brand-mallow-kids", "NDR", NO_SUNDAY, false, "13:00", "22:00", 1, 1.5, ["emp-21"], []);

  // 18. Hearth & Co (emp-22, daily except holidays, evening, backup emp-21) — 4.0h total
  addProcess("brand-hearth-co", "CS", ALL_DAYS, false, "13:00", "22:00", 1, 2.0, ["emp-22"], ["emp-21"]);
  addProcess("brand-hearth-co", "ACC", ALL_DAYS, false, "13:00", "22:00", 1, 1.0, ["emp-22"], ["emp-21"]);
  addProcess("brand-hearth-co", "Retention", ALL_DAYS, false, "13:00", "22:00", 1, 1.0, ["emp-22"], ["emp-21"]);

  // 19. Opal Skincare (shared 2: emp-23, emp-24, all 365 days, evening)
  addProcess("brand-opal-skincare", "CS", ALL_DAYS, true, "13:00", "22:00", 1, 2.0, ["emp-23"], ["emp-24"]);
  addProcess("brand-opal-skincare", "ACC", ALL_DAYS, true, "13:00", "22:00", 1, 1.5, ["emp-23"], ["emp-24"]);
  addProcess("brand-opal-skincare", "Retention", ALL_DAYS, true, "13:00", "22:00", 1, 1.5, ["emp-24"], ["emp-23"]);
  addProcess("brand-opal-skincare", "NDR", ALL_DAYS, true, "13:00", "22:00", 1, 1.5, ["emp-24"], ["emp-23"]);

  // --- Pod D: Harbor ---
  // 20. Indigo Loom (emp-25, all 365 days, backup emp-26) — 4.0h total
  addProcess("brand-indigo-loom", "CS", ALL_DAYS, true, "09:00", "18:00", 1, 1.5, ["emp-25"], ["emp-26"]);
  addProcess("brand-indigo-loom", "ACC", ALL_DAYS, true, "09:00", "18:00", 1, 1.0, ["emp-25"], ["emp-26"]);
  addProcess("brand-indigo-loom", "Retention", ALL_DAYS, true, "09:00", "18:00", 1, 0.75, ["emp-25"], ["emp-26"]);
  addProcess("brand-indigo-loom", "NDR", ALL_DAYS, true, "09:00", "18:00", 1, 0.75, ["emp-25"], ["emp-26"]);

  // 21. Tide & Salt (emp-26, daily except holidays, backup emp-25) — 3.5h total
  addProcess("brand-tide-salt", "CS", ALL_DAYS, false, "09:00", "18:00", 1, 1.5, ["emp-26"], ["emp-25"]);
  addProcess("brand-tide-salt", "ACC", ALL_DAYS, false, "09:00", "18:00", 1, 1.0, ["emp-26"], ["emp-25"]);
  addProcess("brand-tide-salt", "NDR", ALL_DAYS, false, "09:00", "18:00", 1, 1.0, ["emp-26"], ["emp-25"]);

  // 22. Juniper Pets (emp-27, no Sundays or holidays, backup emp-28) — 3.5h total
  addProcess("brand-juniper-pets", "CS", NO_SUNDAY, false, "09:00", "18:00", 1, 2.0, ["emp-27"], ["emp-28"]);
  addProcess("brand-juniper-pets", "Retention", NO_SUNDAY, false, "09:00", "18:00", 1, 1.5, ["emp-27"], ["emp-28"]);

  // 23. Quill Paper (emp-28, daily except holidays, backup emp-27) — 3.5h total
  addProcess("brand-quill-paper", "CS", ALL_DAYS, false, "09:00", "18:00", 1, 2.0, ["emp-28"], ["emp-27"]);
  addProcess("brand-quill-paper", "ACC", ALL_DAYS, false, "09:00", "18:00", 1, 1.5, ["emp-28"], ["emp-27"]);

  // 24. Verbena Tea (shared 2: emp-29, emp-30, daily except holidays, evening)
  addProcess("brand-verbena-tea", "CS", ALL_DAYS, false, "13:00", "22:00", 1, 2.0, ["emp-29"], ["emp-30"]);
  addProcess("brand-verbena-tea", "ACC", ALL_DAYS, false, "13:00", "22:00", 1, 1.5, ["emp-30"], ["emp-29"]);
  addProcess("brand-verbena-tea", "Retention", ALL_DAYS, false, "13:00", "22:00", 1, 1.5, ["emp-29"], ["emp-30"]);
  addProcess("brand-verbena-tea", "NDR", ALL_DAYS, false, "13:00", "22:00", 1, 1.5, ["emp-30"], ["emp-29"]);

  // 25. Solace Audio (shared 2: emp-31, emp-32, no Sundays or holidays, evening)
  addProcess("brand-solace-audio", "CS", NO_SUNDAY, false, "13:00", "22:00", 1, 2.0, ["emp-31"], ["emp-32"]);
  addProcess("brand-solace-audio", "ACC", NO_SUNDAY, false, "13:00", "22:00", 1, 1.5, ["emp-31"], ["emp-32"]);
  addProcess("brand-solace-audio", "Retention", NO_SUNDAY, false, "13:00", "22:00", 1, 1.5, ["emp-32"], ["emp-31"]);
  addProcess("brand-solace-audio", "NDR", NO_SUNDAY, false, "13:00", "22:00", 1, 1.5, ["emp-32"], ["emp-31"]);

  const holidays: Holiday[] = [
    { id: "hol-2027-01-01", date: "2027-01-01", name: "New Year's Day" },
    { id: "hol-2027-01-26", date: "2027-01-26", name: "Republic Day" },
  ];

  const leaves: Leave[] = [
    // Planted unsolvable case: both Tamil CS people are approved off on 26 Jan
    {
      id: "leave-kaveri-26",
      employee_id: "emp-08",
      date: "2027-01-26",
      type: "planned",
      status: "approved",
    },
    {
      id: "leave-kaveri-backup-26",
      employee_id: "emp-03",
      date: "2027-01-26",
      type: "planned",
      status: "approved",
    },
    // Demo change: owner of all-processes 365-day brand requests leave on 16 Jan
    {
      id: "leave-kettle-16",
      employee_id: "emp-01",
      date: "2027-01-16",
      type: "planned",
      status: "pending",
    },
  ];

  const unavailability: Unavailability[] = [
    {
      id: "unavail-01",
      employee_id: "emp-04",
      weekday: 3,
      date: null,
      note: "Part-time evening lecture (unavailable Wednesdays)",
    },
  ];

  return {
    pods,
    employees,
    brands,
    brand_processes,
    coverage_overrides: [],
    assignments,
    holidays,
    unavailability,
    leaves,
    rosters: [],
    roster_days: [],
    duties: [],
    change_log: [],
  };
}
