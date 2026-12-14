export interface SpecialisedStaff {
  _id: string;
  name: string;
  specialisations?: string[];
  status?: string;
}

export function filterStaffByTerms<T extends SpecialisedStaff>(
  staffList: T[],
  terms: Array<string | undefined | null>
): { items: T[]; filteredByMatch: boolean } {
  const cleanTerms = terms
    .map((t) => (t || "").trim().toLowerCase())
    .filter((t) => t.length >= 2);

  if (cleanTerms.length === 0) {
    return { items: staffList, filteredByMatch: false };
  }

  const matched = staffList.filter((st) => {
    const specs = (st.specialisations || []).map((s) => s.trim().toLowerCase()).filter(Boolean);
    return specs.some((sp) =>
      cleanTerms.some((term) => sp.includes(term) || term.includes(sp))
    );
  });

  if (matched.length > 0) {
    return { items: matched, filteredByMatch: true };
  }

  return { items: staffList, filteredByMatch: false };
}
