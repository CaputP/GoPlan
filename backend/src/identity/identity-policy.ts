interface IdentityEligibility {
  administrativeStatus?: string;
  profileComplete?: boolean;
  universityApprovalValid?: boolean;
  ageApprovalValid?: boolean;
}

export function isSocialEligible(eligibility?: IdentityEligibility): boolean {
  return (
    eligibility?.administrativeStatus === 'enabled' &&
    eligibility.profileComplete === true &&
    eligibility.universityApprovalValid === true &&
    eligibility.ageApprovalValid === true
  );
}
