import jwt from 'jsonwebtoken';
export function createToken(user) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured');
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
}
export function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role, phone: user.phone,
    department: user.department, graduationYear: user.graduationYear, cgpa: user.cgpa, skills: user.skills,
    summary: user.summary, education: user.education, specialization: user.specialization, experience: user.experience, achievements: user.achievements, certifications: user.certifications, codingProfiles: user.codingProfiles, linkedin: user.linkedin, github: user.github,
    portfolio: user.portfolio, company: user.company, designation: user.designation, companyWebsite: user.companyWebsite,
    bio: user.bio, resume: user.resume ? { originalName: user.resume.originalName, mimeType: user.resume.mimeType, size: user.resume.size, uploadedAt: user.resume.uploadedAt } : null };
}
