import { Navbar } from '@/components/layout/Navbar';
import { Badge, Button, Card, HireFlowLogo } from '@/components/ui/primitives';
import {
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  FileSearch,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import Link from 'next/link';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* 1. Professional Navigation Bar */}
      <Navbar />

      {/* 2. Hero Section + 3. AI Description + 4. Dual CTAs */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6">
          <Badge variant="indigo" className="mb-6 px-3 py-1 text-xs">
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            Explainable AI Recruitment &amp; ATS Platform
          </Badge>
          <h1 className="mx-auto max-w-4xl text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl">
            Find the Right Talent. Faster. Smarter.{' '}
            <span className="text-indigo-600">With AI.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
            HireFlow AI connects exceptional candidates with the right opportunities through
            intelligent resume analysis, semantic job matching, and streamlined recruitment
            workflows.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link href="/register?role=CANDIDATE">
              <Button size="lg">
                Find Your Next Role
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/register?role=RECRUITER">
              <Button size="lg" variant="outline">
                Hire With AI
              </Button>
            </Link>
            <Link href="/jobs">
              <Button size="lg" variant="ghost">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Try AI Match Sandbox
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            No credit card required for demo workspaces • Role-based portals for Candidates &amp; Recruiters
          </p>
        </div>
      </section>

      {/* 5. Platform Feature Showcase */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">
            Built for Modern Hiring Teams &amp; Candidates
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">
            Every workflow is backed by structured PostgreSQL data, background job queues, and
            transparent AI scoring.
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            {
              icon: <FileSearch className="h-6 w-6 text-indigo-600" />,
              title: 'Intelligent Resume Parsing',
              desc: 'PDF resumes are validated, stored privately, and structured into normalized skills, experience, and education.',
            },
            {
              icon: <Target className="h-6 w-6 text-indigo-600" />,
              title: 'Explainable AI Matching',
              desc: 'Multi-factor scoring across required skills, preferred skills, experience, and semantic similarity—never a black box.',
            },
            {
              icon: <Layers className="h-6 w-6 text-indigo-600" />,
              title: 'End-to-End ATS Pipeline',
              desc: 'Manage job postings, shortlist candidates, record private team notes, schedule interviews, and track every status change.',
            },
            {
              icon: <Brain className="h-6 w-6 text-indigo-600" />,
              title: 'Skill Gap & Learning Guidance',
              desc: 'Neutral identification of skills not yet evidenced in a resume with actionable learning topics.',
            },
            {
              icon: <BarChart3 className="h-6 w-6 text-indigo-600" />,
              title: 'Real-Time Hiring Analytics',
              desc: 'Measure shortlisting rates, interview conversion, pipeline distribution, and time-to-hire from live records.',
            },
            {
              icon: <ShieldCheck className="h-6 w-6 text-indigo-600" />,
              title: 'Enterprise-Grade Security',
              desc: 'HttpOnly cookie authentication, refresh token rotation, company-level data isolation, and signed resume URLs.',
            },
          ].map((f) => (
            <Card key={f.title} className="flex flex-col gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50">
                {f.icon}
              </div>
              <h3 className="text-lg font-semibold text-slate-900">{f.title}</h3>
              <p className="text-sm leading-relaxed text-slate-600">{f.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* 6. How the Platform Works */}
      <section className="border-y border-slate-100 bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold text-slate-900">How HireFlow AI Works</h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Upload & Structure',
                desc: 'Candidates upload PDF resumes; recruiters publish structured roles with required and preferred skills.',
              },
              {
                step: '02',
                title: 'Analyze & Match',
                desc: 'Our FastAPI engine normalizes skills, generates vector embeddings, and computes an explainable match breakdown.',
              },
              {
                step: '03',
                title: 'Shortlist & Interview',
                desc: 'Teams review match evidence, collaborate with private notes, and schedule conflict-free interviews.',
              },
            ].map((s) => (
              <div key={s.step} className="rounded-xl border border-slate-200 bg-white p-6">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Step {s.step}
                </span>
                <h3 className="mt-2 text-lg font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. AI Resume Matching Demonstration & 8. Recruiter Workflow Demo */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <Badge variant="indigo">Explainable Scoring Breakdown</Badge>
            <h2 className="mt-4 text-3xl font-bold text-slate-900">
              Transparent Match Evidence, Not Arbitrary Numbers
            </h2>
            <p className="mt-4 text-slate-600">
              Every candidate-job match breaks down required skills (40%), preferred skills (15%),
              experience alignment (20%), semantic relevance (20%), and education (5%). Protected
              attributes are never used.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Matched skills &amp; missing required skills clearly separated
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Neutral language for unverified or missing resume evidence
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Personalized learning topics for candidate growth
              </li>
            </ul>
          </div>
          <Card className="bg-slate-900 text-white">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  Sample Match Output Schema
                </p>
                <p className="text-lg font-semibold">Senior Full-Stack Engineer</p>
              </div>
              <div className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xl font-bold">87%</div>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <div>
                <span className="text-slate-400">Matched Skills: </span>
                <span className="text-emerald-400">React, TypeScript, Node.js, PostgreSQL</span>
              </div>
              <div>
                <span className="text-slate-400">Not Found in Resume: </span>
                <span className="text-amber-300">AWS (Recommended: IAM, VPC, ECS)</span>
              </div>
              <div className="rounded-lg bg-slate-800/80 p-3 text-xs text-slate-300">
                Explanation: Strong alignment across core frontend and backend stack; cloud
                deployment experience should be verified during technical screening.
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* 9. Analytics Feature Preview & 10/11. Candidate & Recruiter Benefits */}
      <section id="recruiters" className="border-y border-slate-100 bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-8 md:grid-cols-2">
            <Card>
              <div className="flex items-center gap-2 text-indigo-600">
                <Zap className="h-5 w-5" />
                <span className="text-xs font-bold uppercase tracking-wider">For Candidates</span>
              </div>
              <h3 className="mt-3 text-2xl font-bold text-slate-900">
                Stand Out With Verified Skills &amp; Clear Feedback
              </h3>
              <ul className="mt-5 space-y-3 text-sm text-slate-600">
                <li>• Multi-version PDF resume management with AI extraction review</li>
                <li>• Personalized job recommendations with clear matching reasons</li>
                <li>• Real-time application status timeline &amp; interview notifications</li>
                <li>• Actionable learning topics for missing role skills</li>
              </ul>
            </Card>
            <Card>
              <div className="flex items-center gap-2 text-indigo-600">
                <Users className="h-5 w-5" />
                <span className="text-xs font-bold uppercase tracking-wider">For Recruiters</span>
              </div>
              <h3 className="mt-3 text-2xl font-bold text-slate-900">
                Streamline Screening, Collaboration &amp; Analytics
              </h3>
              <ul className="mt-5 space-y-3 text-sm text-slate-600">
                <li>• Company-isolated ATS pipeline with table &amp; status tracking</li>
                <li>• Explainable AI match scores &amp; private team evaluation notes</li>
                <li>• Conflict-aware interview scheduling across hiring panels</li>
                <li>• Live Recharts dashboards for conversion &amp; time-to-hire</li>
              </ul>
            </Card>
          </div>
        </div>
      </section>

      {/* 12. Sample Testimonials */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="text-center">
          <Badge variant="slate">Sample Customer Stories</Badge>
          <h2 className="mt-3 text-3xl font-bold text-slate-900">
            Designed for High-Velocity Engineering Teams
          </h2>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              quote:
                'Having an explainable breakdown for every applicant cut our initial resume screening time in half while keeping humans in full control.',
              author: 'Sample Recruiter — NovaTech Systems',
            },
            {
              quote:
                'Seeing which skills were matched and what topics to study next made my job search focused and transparent.',
              author: 'Sample Candidate — Full-Stack Engineer',
            },
            {
              quote:
                'Conflict-free interview scheduling and private team notes replaced three separate spreadsheets.',
              author: 'Sample Hiring Manager — CloudScale Labs',
            },
          ].map((t) => (
            <Card key={t.author} className="flex flex-col justify-between">
              <p className="text-sm italic text-slate-600">&ldquo;{t.quote}&rdquo;</p>
              <p className="mt-4 text-xs font-semibold text-slate-900">{t.author}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* 13. Pricing Section (Demo Plans) */}
      <section id="pricing" className="border-y border-slate-100 bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center">
            <Badge variant="indigo">Demo Pricing Plans</Badge>
            <h2 className="mt-3 text-3xl font-bold text-slate-900">Simple, Transparent Tiers</h2>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                name: 'Candidate Free',
                price: '$0',
                desc: 'For job seekers building profiles and tracking applications.',
                features: ['Unlimited job search & saved jobs', 'PDF resume parsing', 'Personalized recommendations'],
              },
              {
                name: 'Growth Team (Demo)',
                price: '$99/mo',
                desc: 'For growing startups hiring across engineering and product.',
                features: ['Up to 15 active job postings', 'Explainable AI candidate matching', 'Interview scheduling & analytics'],
                highlighted: true,
              },
              {
                name: 'Enterprise (Demo)',
                price: 'Custom',
                desc: 'For organizations requiring custom SSO and dedicated SLA.',
                features: ['Unlimited jobs & team members', 'Audit logs & compliance controls', 'Dedicated AI model configuration'],
              },
            ].map((plan) => (
              <Card
                key={plan.name}
                className={plan.highlighted ? 'border-2 border-indigo-600 ring-4 ring-indigo-50' : ''}
              >
                <h3 className="text-lg font-semibold text-slate-900">{plan.name}</h3>
                <p className="mt-2 text-3xl font-bold text-slate-900">{plan.price}</p>
                <p className="mt-2 text-sm text-slate-600">{plan.desc}</p>
                <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                      {feat}
                    </li>
                  ))}
                </ul>
                <Link href="/register" className="mt-6 block">
                  <Button variant={plan.highlighted ? 'primary' : 'outline'} className="w-full">
                    Get Started
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 14. FAQ Section */}
      <section className="mx-auto max-w-4xl px-4 py-20 sm:px-6">
        <h2 className="text-center text-3xl font-bold text-slate-900">Frequently Asked Questions</h2>
        <div className="mt-10 space-y-4">
          {[
            {
              q: 'Does HireFlow AI automatically reject candidates?',
              a: 'No. AI match scores and skill gap analyses are strictly decision-support tools for human reviewers. Protected attributes are never used in scoring.',
            },
            {
              q: 'What happens if an external LLM API key is not configured?',
              a: 'HireFlow AI includes a deterministic local development fallback engine for resume parsing, embeddings, and explainable matching, clearly labeled as local-fallback.',
            },
            {
              q: 'How are uploaded resumes secured?',
              a: 'Only validated PDF files are accepted, stored in private object storage, and served exclusively via authorized short-lived signed download URLs.',
            },
          ].map((item) => (
            <Card key={item.q}>
              <h3 className="text-base font-semibold text-slate-900">{item.q}</h3>
              <p className="mt-2 text-sm text-slate-600">{item.a}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* 15. Professional Footer */}
      <footer className="border-t border-slate-200 bg-slate-900 py-12 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 text-white">
            <HireFlowLogo className="[&_span]:text-white" />
          </div>
          <div className="flex gap-6 text-sm">
            <Link href="/jobs" className="hover:text-white">
              Find Jobs
            </Link>
            <Link href="/login" className="hover:text-white">
              Login
            </Link>
            <Link href="/register" className="hover:text-white">
              Get Started
            </Link>
          </div>
          <p className="text-xs">© {new Date().getFullYear()} HireFlow AI. Portfolio SaaS Platform.</p>
        </div>
      </footer>
    </div>
  );
}
