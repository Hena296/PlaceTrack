const norm = value => String(value || '').toLowerCase();
export function scoreCandidate(student, job) {
  const required = (job.skills || []).map(s => norm(s).trim()).filter(Boolean);
  const candidateSkills = (student?.skills || []).map(norm);
  const resumeText = norm(student?.resume?.extractedText);
  const matched = required.filter(skill => candidateSkills.some(s => s.includes(skill) || skill.includes(s)) || resumeText.includes(skill));
  const missing = required.filter(skill => !matched.includes(skill));
  const skillScore = required.length ? Math.round((matched.length / required.length) * 55) : 20;
  const cgpaScore = job.minCgpa > 0 ? Math.max(0, Math.min(20, Math.round((Number(student?.cgpa || 0) / 10) * 20))) : 15;
  const deptOk = !job.eligibleDepartments?.length || job.eligibleDepartments.some(d => norm(d) === norm(student?.department));
  const yearOk = !job.graduationYears?.length || job.graduationYears.includes(Number(student?.graduationYear));
  const eligibilityScore = (deptOk ? 5 : 0) + (yearOk ? 5 : 0);
  const resumeScore = student?.resume?.extractedText ? 10 : (student?.resume ? 5 : 0);
  const score = Math.min(100, skillScore + cgpaScore + eligibilityScore + resumeScore);
  const reasons = [];
  if (matched.length) reasons.push(`Matched skills: ${matched.join(', ')}`);
  if (missing.length) reasons.push(`Skills not found: ${missing.join(', ')}`);
  if (job.minCgpa) reasons.push(`CGPA ${student?.cgpa ?? 'not provided'}; job minimum ${job.minCgpa}`);
  if (!deptOk) reasons.push('Department does not match the job eligibility criteria');
  if (!yearOk) reasons.push('Graduation year does not match the job eligibility criteria');
  if (!student?.resume) reasons.push('No resume uploaded');
  return { score, recommendation: score >= 75 ? 'STRONG_MATCH' : score >= 45 ? 'REVIEW' : 'LOW_MATCH', reasons, matchedSkills: matched };
}
