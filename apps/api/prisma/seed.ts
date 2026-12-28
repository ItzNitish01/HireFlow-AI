import {
  ApplicationStatus,
  CompanyRole,
  EmploymentType,
  InterviewStatus,
  InterviewType,
  JobStatus,
  PrismaClient,
  SkillCategory,
  UserRole,
  WorkMode,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed script is disabled in production.');
  }

  const passwordHash = await bcrypt.hash('HireFlow@2026!', 10);

  // 1. Skills Catalog
  const skillsData: Array<{ name: string; normalizedName: string; category: SkillCategory }> = [
    { name: 'TypeScript', normalizedName: 'typescript', category: SkillCategory.PROGRAMMING_LANGUAGES },
    { name: 'JavaScript', normalizedName: 'javascript', category: SkillCategory.PROGRAMMING_LANGUAGES },
    { name: 'Python', normalizedName: 'python', category: SkillCategory.PROGRAMMING_LANGUAGES },
    { name: 'React', normalizedName: 'react', category: SkillCategory.FRAMEWORKS },
    { name: 'Next.js', normalizedName: 'next.js', category: SkillCategory.FRAMEWORKS },
    { name: 'Node.js', normalizedName: 'node.js', category: SkillCategory.FRAMEWORKS },
    { name: 'NestJS', normalizedName: 'nestjs', category: SkillCategory.FRAMEWORKS },
    { name: 'FastAPI', normalizedName: 'fastapi', category: SkillCategory.FRAMEWORKS },
    { name: 'PostgreSQL', normalizedName: 'postgresql', category: SkillCategory.DATABASES },
    { name: 'Redis', normalizedName: 'redis', category: SkillCategory.DATABASES },
    { name: 'Docker', normalizedName: 'docker', category: SkillCategory.DEVOPS },
    { name: 'AWS', normalizedName: 'aws', category: SkillCategory.CLOUD },
  ];

  const skills: Record<string, string> = {};
  for (const s of skillsData) {
    const rec = await prisma.skill.upsert({
      where: { normalizedName: s.normalizedName },
      update: {},
      create: s,
    });
    skills[s.name] = rec.id;
  }

  // 2. Users (Admin, Recruiter, Candidate)
  await prisma.user.upsert({
    where: { email: 'admin@hireflow.ai' },
    update: {},
    create: {
      email: 'admin@hireflow.ai',
      passwordHash,
      fullName: 'Platform Admin',
      role: UserRole.ADMIN,
      emailVerified: true,
    },
  });

  const recruiterUser = await prisma.user.upsert({
    where: { email: 'recruiter@novatech.io' },
    update: {},
    create: {
      email: 'recruiter@novatech.io',
      passwordHash,
      fullName: 'Elena Vance',
      role: UserRole.RECRUITER,
      emailVerified: true,
      recruiterProfile: {
        create: { title: 'Lead Technical Recruiter', phone: '+1-555-0101' },
      },
    },
  });

  const candidateUser = await prisma.user.upsert({
    where: { email: 'alex.rivera@example.com' },
    update: {},
    create: {
      email: 'alex.rivera@example.com',
      passwordHash,
      fullName: 'Alex Rivera',
      role: UserRole.CANDIDATE,
      emailVerified: true,
      candidateProfile: {
        create: {
          headline: 'Senior Full-Stack Engineer (React, Next.js, Node.js, PostgreSQL)',
          location: 'Austin, TX (Remote)',
          phone: '+1-555-0199',
          summary:
            'Full-stack software engineer with 5+ years building high-throughput SaaS platforms with TypeScript, React, NestJS, and PostgreSQL.',
          yearsOfExperience: 5,
          currentJobTitle: 'Senior Software Engineer',
          currentCompany: 'CloudScale Labs',
          expectedSalaryMin: 140000,
          expectedSalaryMax: 170000,
          employmentPrefs: [EmploymentType.FULL_TIME],
          preferredLocations: ['Remote', 'Austin, TX'],
          githubUrl: 'https://github.com/alexrivera-dev',
          linkedinUrl: 'https://linkedin.com/in/alexrivera-dev',
        },
      },
    },
    include: { candidateProfile: true },
  });

  // 3. Company & Membership
  const company = await prisma.company.upsert({
    where: { slug: 'novatech-systems' },
    update: {},
    create: {
      name: 'NovaTech Systems',
      slug: 'novatech-systems',
      industry: 'Enterprise Cloud & AI',
      companySize: '201-500',
      headquarters: 'San Francisco, CA',
      locations: ['San Francisco, CA', 'Remote'],
      website: 'https://novatech.example.com',
      description: 'Building next-generation cloud developer infrastructure and AI tooling.',
      isVerified: true,
    },
  });

  await prisma.companyMember.upsert({
    where: { companyId_userId: { companyId: company.id, userId: recruiterUser.id } },
    update: {},
    create: { companyId: company.id, userId: recruiterUser.id, role: CompanyRole.OWNER },
  });

  // 4. Jobs
  const existingJobs = await prisma.job.count({ where: { companyId: company.id } });
  if (existingJobs === 0) {
    const job1 = await prisma.job.create({
      data: {
        companyId: company.id,
        createdById: recruiterUser.id,
        title: 'Senior Full-Stack Engineer',
        department: 'Platform Engineering',
        employmentType: EmploymentType.FULL_TIME,
        workMode: WorkMode.REMOTE,
        location: 'Remote (US)',
        salaryMin: 150000,
        salaryMax: 185000,
        experienceMinYears: 4,
        experienceMaxYears: 8,
        description:
          'We are seeking a Senior Full-Stack Engineer to architect and scale our core SaaS platform using React, Next.js, NestJS, PostgreSQL, and AWS.',
        responsibilities:
          'Design resilient REST APIs, build accessible Next.js interfaces, optimize PostgreSQL queries, and mentor engineers.',
        educationRequirement: "Bachelor's degree in Computer Science or equivalent experience",
        seniorityLevel: 'SENIOR',
        jobCategory: 'ENGINEERING',
        openings: 2,
        status: JobStatus.PUBLISHED,
        publishedAt: new Date(),
        skills: {
          create: [
            { skillId: skills['TypeScript'], isRequired: true },
            { skillId: skills['React'], isRequired: true },
            { skillId: skills['Next.js'], isRequired: true },
            { skillId: skills['Node.js'], isRequired: true },
            { skillId: skills['PostgreSQL'], isRequired: true },
            { skillId: skills['AWS'], isRequired: false },
            { skillId: skills['Docker'], isRequired: false },
          ],
        },
      },
    });

    await prisma.job.create({
      data: {
        companyId: company.id,
        createdById: recruiterUser.id,
        title: 'AI Backend Engineer (Python / FastAPI)',
        department: 'Applied AI',
        employmentType: EmploymentType.FULL_TIME,
        workMode: WorkMode.HYBRID,
        location: 'San Francisco, CA',
        salaryMin: 165000,
        salaryMax: 205000,
        experienceMinYears: 3,
        description:
          'Build semantic search, document extraction pipelines, and explainable ML scoring microservices in Python and FastAPI.',
        status: JobStatus.PUBLISHED,
        publishedAt: new Date(),
        seniorityLevel: 'SENIOR',
        jobCategory: 'DATA_AI',
        skills: {
          create: [
            { skillId: skills['Python'], isRequired: true },
            { skillId: skills['FastAPI'], isRequired: true },
            { skillId: skills['PostgreSQL'], isRequired: true },
            { skillId: skills['Redis'], isRequired: false },
          ],
        },
      },
    });

    if (candidateUser.candidateProfile) {
      const candId = candidateUser.candidateProfile.id;
      for (const skillName of ['TypeScript', 'React', 'Next.js', 'Node.js', 'PostgreSQL', 'Docker']) {
        await prisma.candidateSkill.upsert({
          where: { candidateProfileId_skillId: { candidateProfileId: candId, skillId: skills[skillName] } },
          update: {},
          create: { candidateProfileId: candId, skillId: skills[skillName], isVerified: true },
        });
      }

      const app = await prisma.application.create({
        data: {
          jobId: job1.id,
          candidateProfileId: candId,
          status: ApplicationStatus.SHORTLISTED,
          coverLetter: 'Excited to contribute to NovaTech Systems platform architecture.',
          statusHistory: {
            create: [
              { toStatus: ApplicationStatus.APPLIED, changedById: candidateUser.id },
              {
                fromStatus: ApplicationStatus.APPLIED,
                toStatus: ApplicationStatus.SHORTLISTED,
                changedById: recruiterUser.id,
                reason: 'Strong full-stack TypeScript & PostgreSQL background',
              },
            ],
          },
        },
      });

      await prisma.matchResult.create({
        data: {
          applicationId: app.id,
          candidateProfileId: candId,
          jobId: job1.id,
          score: 91,
          breakdownJson: {
            required_skills_score: 100,
            preferred_skills_score: 50,
            experience_score: 100,
            semantic_score: 86,
            education_score: 100,
          },
          matchedSkills: ['TypeScript', 'React', 'Next.js', 'Node.js', 'PostgreSQL'],
          missingSkills: [],
          explanation:
            'Strong alignment across all 5 required skills and 5+ years of full-stack experience.',
        },
      });

      await prisma.interview.create({
        data: {
          applicationId: app.id,
          scheduledById: recruiterUser.id,
          interviewType: InterviewType.TECHNICAL,
          status: InterviewStatus.SCHEDULED,
          startTime: new Date(Date.now() + 48 * 3600 * 1000),
          endTime: new Date(Date.now() + 49 * 3600 * 1000),
          timezone: 'America/Los_Angeles',
          meetingUrl: 'https://meet.example.com/novatech-tech-interview',
          notes: 'System design and TypeScript architecture discussion.',
          interviewers: { create: [{ userId: recruiterUser.id }] },
        },
      });

      await prisma.notification.create({
        data: {
          userId: candidateUser.id,
          type: 'INTERVIEW_SCHEDULED',
          title: 'Technical Interview Scheduled',
          message: 'NovaTech Systems scheduled a technical interview for Senior Full-Stack Engineer.',
          link: '/candidate/applications',
        },
      });
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
