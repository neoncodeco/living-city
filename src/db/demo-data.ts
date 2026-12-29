import type { Facing, ProjectView, UnitStatus, UnitView } from "@/schemas/property";

/**
 * Fictional demo content. The seed script and the standalone preview both read it.
 * The legal fields are placeholders on purpose and must never look like real numbers.
 */
export const demoTypes = [
  { layout: "A", name: "Type A", sizeSqft: 1640, beds: 3, baths: 2, balconies: 1 },
  { layout: "B", name: "Type B", sizeSqft: 1380, beds: 2, baths: 2, balconies: 1 },
] as const;

const columns: { letter: string; layout: "A" | "B"; facing: Facing }[] = [
  { letter: "A", layout: "A", facing: "south-west" },
  { letter: "B", layout: "B", facing: "south-east" },
  { letter: "C", layout: "A", facing: "north-west" },
  { letter: "D", layout: "B", facing: "north-east" },
];

// One letter per unit (a, b, s), floor 1 first.
const statuses = ["ssss", "ssbs", "sbsa", "bass", "saab", "absa", "aaba", "basa", "abaa", "saba"];
const names: Record<string, UnitStatus> = { a: "available", b: "booked", s: "sold" };

function demoUnits(): UnitView[] {
  return statuses.flatMap((row, i) =>
    columns.map((col, c) => {
      const floor = i + 1;
      const type = demoTypes.find((t) => t.layout === col.layout)!;
      const rate = 8200 + floor * 110 + (col.facing.startsWith("south") ? 450 : 0);
      const code = `${floor}${col.letter}`;
      return {
        id: `demo-${code}`,
        code,
        objectName: `A_${String(floor).padStart(2, "0")}_${code}`,
        floor,
        facing: col.facing,
        status: names[row[c]],
        priceBdt: floor === 10 ? null : Math.round((rate * type.sizeSqft) / 50_000) * 50_000,
        typeName: type.name,
        layout: col.layout,
        sizeSqft: type.sizeSqft,
        beds: type.beds,
        baths: type.baths,
        balconies: type.balconies,
      };
    }),
  );
}

export const demoProject: ProjectView = {
  slug: "nodirpar",
  name: "Nodirpar",
  nameBn: "নদীরপাড়",
  address: "Sample riverside plot, Dhaka",
  status: "ongoing",
  storeys: 10,
  landKatha: 14,
  handoverDate: "2028-12-31",
  registrationNo: "Demo: add developer registration number",
  approvalNo: "Demo: add plan approval number",
  approvalDate: "Demo: add approval date",
  facilities: ["2 lifts", "Generator", "Covered parking", "Rooftop garden", "Rainwater store", "24-hour security"],
  isDemo: true,
  units: demoUnits(),
};
