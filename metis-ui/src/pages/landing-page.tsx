import { useEffect, useRef } from "react"
import {
  ArrowRight,
  BookOpen,
  Braces,
  Cloud,
  Compass,
  PlayCircle,
  Radar,
  ShieldCheck,
  Sparkles,
  WandSparkles,
} from "lucide-react"
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { useMetisSession } from "@/lib/metis-session"

const trustLogos = ["Lumen", "Aether", "Northline", "Index", "Everyl"]

const storySteps = [
  {
    step: "01",
    title: "Design intelligent agents",
    description:
      "Define how your agents reason, respond, and work inside one calm workspace.",
    icon: WandSparkles,
    tone: "bg-muted",
  },
  {
    step: "02",
    title: "Give them superpowers",
    description:
      "Attach reusable tools, APIs, and actions without rebuilding the same capability twice.",
    icon: Braces,
    tone: "bg-muted",
  },
  {
    step: "03",
    title: "Ground every answer",
    description:
      "Add project knowledge, internal references, and long-term memory where it matters.",
    icon: BookOpen,
    tone: "bg-muted",
  },
  {
    step: "04",
    title: "Run, learn, and improve",
    description:
      "Inspect runs, watch conversations, and publish agents that are ready for production.",
    icon: Radar,
    tone: "bg-muted",
  },
]

const metrics = [
  { label: "Uptime SLA", value: "99.9%", tone: "text-foreground" },
  { label: "Median latency", value: "<250ms", tone: "text-[#0066ff]" },
  { label: "Requests processed", value: "2.4M+", tone: "text-foreground" },
  { label: "Active teams", value: "10k+", tone: "text-foreground" },
]

const testimonials = [
  {
    quote:
      "Metis became the creative backbone of our AI product. The system feels calm, clear, and deeply production-ready.",
    name: "Sarah Chen",
    role: "Head of Design, Everly",
  },
  {
    quote:
      "The OpenAI-compatible layer let us plug Metis into our existing stack in days, not quarters.",
    name: "Alex Morgan",
    role: "CTO, Northfield",
  },
]

const footerColumns = [
  {
    title: "Product",
    links: [
      "Overview",
      "Agents",
      "Tools",
      "Knowledge Bases",
      "Runs",
      "Conversations",
    ],
  },
  {
    title: "Resources",
    links: ["Documentation", "Guides", "API Reference", "Case Studies", "Blog", "Changelog"],
  },
  {
    title: "Company",
    links: ["About Metis", "Careers", "Security", "Trust Center", "Partners", "Contact"],
  },
  {
    title: "Legal",
    links: [
      "Privacy Policy",
      "Terms of Service",
      "Acceptable Use",
      "Data Processing",
      "Cookies",
    ],
  },
]

gsap.registerPlugin(ScrollTrigger)

export function LandingPage() {
  const { authenticated } = useMetisSession()
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return
    }

    const media = gsap.matchMedia()
    const context = gsap.context(() => {
      const heroTimeline = gsap.timeline({
        defaults: {
          ease: "power3.out",
          duration: 0.9,
        },
      })

      heroTimeline
        .from("[data-nav]", { y: -28, opacity: 0 })
        .from("[data-hero-kicker]", { y: 16, opacity: 0 }, "-=0.45")
        .from("[data-hero-title]", { y: 40, opacity: 0 }, "-=0.5")
        .from("[data-hero-body]", { y: 22, opacity: 0 }, "-=0.55")
        .from("[data-hero-actions] > *", { y: 18, opacity: 0, stagger: 0.08 }, "-=0.45")
        .from("[data-logo]", { y: 14, opacity: 0, stagger: 0.05 }, "-=0.4")
        .from("[data-hero-workspace]", { x: 72, scale: 0.96, opacity: 0, duration: 1.15 }, "-=0.9")

      gsap.utils.toArray<HTMLElement>("[data-orb]").forEach((orb, index) => {
        gsap.to(orb, {
          xPercent: index % 2 === 0 ? 12 : -8,
          yPercent: index % 2 === 0 ? -18 : 16,
          ease: "none",
          scrollTrigger: {
            trigger: root,
            start: "top top",
            end: "bottom bottom",
            scrub: 1.35,
          },
        })
      })

      gsap.utils.toArray<HTMLElement>("[data-scroll-section]").forEach((section) => {
        gsap.from(section, {
          y: 80,
          opacity: 0,
          ease: "power3.out",
          duration: 1,
          scrollTrigger: {
            trigger: section,
            start: "top 82%",
            once: true,
          },
        })
      })

      gsap.utils.toArray<HTMLElement>("[data-feature-card]").forEach((item, index) => {
        gsap.from(item, {
          y: 60,
          opacity: 0,
          x: index % 2 === 0 ? -16 : 16,
          ease: "power3.out",
          duration: 0.9,
          scrollTrigger: {
            trigger: item,
            start: "top 88%",
            once: true,
          },
        })
      })

      gsap.utils.toArray<HTMLElement>("[data-story-card]").forEach((item, index) => {
        gsap.from(item, {
          y: 72,
          opacity: 0,
          scale: 0.965,
          rotateZ: index % 2 === 0 ? -1.2 : 1.2,
          ease: "power3.out",
          duration: 0.95,
          scrollTrigger: {
            trigger: item,
            start: "top 88%",
            once: true,
          },
        })
      })

      gsap.utils.toArray<HTMLElement>("[data-stat-pill]").forEach((item, index) => {
        gsap.from(item, {
          y: 34,
          opacity: 0,
          scale: 0.96,
          ease: "power3.out",
          duration: 0.72,
          delay: index * 0.04,
          scrollTrigger: {
            trigger: item,
            start: "top 92%",
            once: true,
          },
        })
      })

      gsap.utils.toArray<HTMLElement>("[data-testimonial]").forEach((item, index) => {
        gsap.from(item, {
          y: 46,
          opacity: 0,
          ease: "power3.out",
          duration: 0.82,
          delay: index * 0.05,
          scrollTrigger: {
            trigger: item,
            start: "top 90%",
            once: true,
          },
        })
      })

      gsap.utils.toArray<HTMLElement>("[data-api-card]").forEach((item, index) => {
        gsap.from(item, {
          y: 54,
          opacity: 0,
          x: index === 0 ? -18 : 18,
          ease: "power3.out",
          duration: 0.95,
          scrollTrigger: {
            trigger: item,
            start: "top 88%",
            once: true,
          },
        })
      })

      gsap.utils.toArray<HTMLElement>("[data-footer-col]").forEach((item, index) => {
        gsap.from(item, {
          y: 26,
          opacity: 0,
          ease: "power3.out",
          duration: 0.78,
          delay: index * 0.04,
          scrollTrigger: {
            trigger: item,
            start: "top 94%",
            once: true,
          },
        })
      })

      media.add("(min-width: 1024px)", () => {
        const heroWorkspace = root.querySelector<HTMLElement>("[data-hero-workspace]")
        const productFlow = root.querySelector<HTMLElement>("[data-product-flow]")
        const apiSurface = root.querySelector<HTMLElement>("[data-api-surface]")
        const finalCta = root.querySelector<HTMLElement>("[data-final-cta]")

        if (heroWorkspace) {
          gsap.fromTo(
            heroWorkspace,
            { y: 0, rotateZ: 0.6 },
            {
              y: -36,
              rotateZ: -0.2,
              ease: "none",
              scrollTrigger: {
                trigger: "[data-hero-section]",
                start: "top top",
                end: "bottom top",
                scrub: 1.2,
              },
            }
          )
        }

        if (productFlow) {
          gsap.fromTo(
            productFlow,
            { y: 90, scale: 0.97, rotateZ: -0.6 },
            {
              y: -30,
              scale: 1.02,
              rotateZ: 0.15,
              ease: "none",
              scrollTrigger: {
                trigger: "[data-product-section]",
                start: "top 78%",
                end: "bottom 26%",
                scrub: 1.05,
              },
            }
          )
        }

        if (apiSurface) {
          gsap.fromTo(
            apiSurface,
            { y: 110, scale: 0.968 },
            {
              y: -32,
              scale: 1.01,
              ease: "none",
              scrollTrigger: {
                trigger: "[data-api-section]",
                start: "top 76%",
                end: "bottom 26%",
                scrub: 1.05,
              },
            }
          )
        }

        if (finalCta) {
          gsap.fromTo(
            finalCta,
            { y: 64, scale: 0.975 },
            {
              y: -16,
              scale: 1.02,
              ease: "none",
              scrollTrigger: {
                trigger: "[data-footer-section]",
                start: "top 82%",
                end: "bottom bottom",
                scrub: 1.2,
              },
            }
          )
        }
      })
    }, root)

    return () => {
      media.revert()
      context.revert()
    }
  }, [])

  return (
    <div ref={rootRef} className="metis-page overflow-hidden px-4 py-4 md:px-6 md:py-6">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          data-orb
          className="metis-orb left-[-14rem] top-[8rem] h-[34rem] w-[34rem] bg-[#0066ff]/[0.04]"
        />
        <div
          data-orb
          className="metis-orb right-[-12rem] top-[-2rem] h-[38rem] w-[38rem] bg-[#0a0a0a]/[0.03]"
        />
        <div
          data-orb
          className="metis-orb left-[28%] top-[32rem] h-[18rem] w-[18rem] bg-[#0066ff]/[0.03]"
        />
        <div
          data-orb
          className="metis-orb right-[22%] top-[78rem] h-[20rem] w-[20rem] bg-[#0a0a0a]/[0.02]"
        />
      </div>

      <div className="relative mx-auto max-w-[1720px] pb-16">
        <LandingNav authenticated={authenticated} />

        <section
          data-scroll-section
          data-hero-section
          className="relative grid min-h-[calc(100svh-6rem)] items-center gap-12 px-0 pb-18 pt-12 lg:grid-cols-[0.43fr_0.57fr] lg:px-0 lg:pb-24 lg:pt-20"
        >
          <div className="relative z-10 space-y-8">
            <div
              data-hero-kicker
              className="inline-flex items-center gap-2 rounded-full border bg-muted px-5 py-3 text-sm font-medium text-[#0066ff] shadow-sm"
            >
              <Sparkles className="size-4" />
              AI workspace for modern teams
            </div>

            <div className="space-y-5">
              <h1
                data-hero-title
                className="metis-editorial max-w-[9ch] text-[clamp(4.6rem,10vw,8.9rem)] leading-[0.9] text-foreground"
              >
                Where AI meets craft.
              </h1>
              <p
                data-hero-body
                className="max-w-[24rem] text-[1.45rem] leading-9 text-muted-foreground"
              >
                Metis is the creative command center for building, testing, and
                running AI agents that do meaningful work.
              </p>
            </div>

            <div data-hero-actions className="flex flex-wrap gap-4">
              <Button
                asChild
                className="h-14 rounded-full bg-[#0066ff] px-8 text-lg text-white shadow-sm active:scale-[0.96] hover:bg-[#0066ff]/90"
              >
                <Link to={authenticated ? "/overview" : "/auth"}>
                  Open the workspace
                  <ArrowRight className="size-5" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-14 rounded-full px-8 text-lg active:scale-[0.96]"
              >
                <a href="#product">
                  <PlayCircle className="size-5" />
                  See how it works
                </a>
              </Button>
            </div>

            <div className="space-y-4 pt-10">
              <div className="metis-kicker">Trusted by creative teams at</div>
              <div className="flex flex-wrap gap-x-10 gap-y-3 text-[1.35rem] font-medium text-muted-foreground/70">
                {trustLogos.map((logo) => (
                  <div key={logo} data-logo>
                    {logo}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <HeroWorkspace />
        </section>

        <section
          id="product"
          data-scroll-section
          data-product-section
          className="relative overflow-hidden border-t px-0 py-20 lg:px-0 lg:py-28"
        >
          <div className="grid gap-14 lg:grid-cols-[0.28fr_0.72fr] lg:items-start lg:gap-16">
            <div className="relative z-10 flex flex-col gap-10">
              <div className="space-y-5">
                <div className="metis-kicker">The Metis way</div>
                <h2 className="metis-editorial max-w-[8ch] text-[clamp(3.6rem,7vw,6.8rem)] leading-[0.92] text-foreground">
                  From intent to impact.
                </h2>
                <p className="max-w-[22rem] text-[1.2rem] leading-9 text-muted-foreground">
                  Build intelligent agents, equip them with tools and knowledge,
                  and run them with confidence in one unified workspace.
                </p>
              </div>

              <div className="grid gap-6">
                {storySteps.map((item) => {
                  const Icon = item.icon
                  return (
                    <div
                      key={item.title}
                      data-feature-card
                      className="grid grid-cols-[auto_1fr] gap-4"
                    >
                      <div
                        className={`mt-1 flex size-12 items-center justify-center rounded-full border ${item.tone} shadow-sm`}
                      >
                        <Icon className="size-5" />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-baseline gap-3">
                          <span className="metis-kicker text-[0.9rem] tracking-[0.14em]">
                            {item.step}
                          </span>
                          <div className="text-[1.55rem] font-medium tracking-[-0.04em]">
                            {item.title}
                          </div>
                        </div>
                        <p className="max-w-[24rem] text-base leading-8 text-muted-foreground">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <ProductFlow />
          </div>
        </section>

        <section
          id="api"
          data-scroll-section
          data-api-section
          className="relative overflow-hidden border-t px-0 py-20 lg:px-0 lg:py-28"
        >
          <div className="grid gap-14 lg:grid-cols-[0.34fr_0.66fr] lg:items-start lg:gap-14">
            <div className="space-y-10">
              <div className="space-y-5">
                <div className="metis-kicker">
                  Trusted by teams building the future
                </div>
                <h2 className="metis-editorial max-w-[8ch] text-[clamp(3.6rem,6.6vw,6.6rem)] leading-[0.92]">
                  Enterprise-grade reliability. Human-first by design.
                </h2>
                <p className="max-w-[24rem] text-[1.15rem] leading-9 text-muted-foreground">
                  Metis gives companies and developers a production-ready way to
                  design agents, expose them safely, and ship them with
                  confidence.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <InlineTrust
                  icon={ShieldCheck}
                  title="SOC 2 Type II"
                  body="In progress"
                />
                <InlineTrust
                  icon={Cloud}
                  title="Your data stays yours"
                  body="No training on your content"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {testimonials.map((item) => (
                  <div
                    key={item.name}
                    data-testimonial
                    className="rounded-lg border bg-muted px-6 py-6 shadow-sm"
                  >
                    <div className="mb-4 text-4xl leading-none text-[#0066ff]/20">
                      "
                    </div>
                    <p className="min-h-[8rem] text-base leading-8 text-muted-foreground">
                      {item.quote}
                    </p>
                    <div className="mt-5 border-t pt-4">
                      <div className="font-medium">{item.name}</div>
                      <div className="text-sm text-muted-foreground">
                        {item.role}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <ApiSurface />
          </div>
        </section>

        <section
          id="resources"
          data-scroll-section
          data-footer-section
          className="relative overflow-hidden border-t px-0 pb-12 pt-20 lg:px-0 lg:pb-16 lg:pt-28"
        >
          <div
            data-final-cta
            className="rounded-xl border bg-muted px-6 py-10 shadow-sm lg:px-10 lg:py-12"
          >
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="flex size-12 items-center justify-center rounded-full border bg-background">
                  <Sparkles className="size-5" />
                </div>
                <div className="metis-kicker">Metis</div>
              </div>

              <div className="grid gap-12 lg:grid-cols-[0.62fr_0.38fr] lg:items-end">
                <div className="space-y-5">
                  <h2 className="metis-editorial max-w-[10ch] text-[clamp(4.1rem,7vw,7rem)] leading-[0.9]">
                    From complexity to clarity.
                  </h2>
                  <p className="max-w-[30rem] text-[1.2rem] leading-9 text-muted-foreground">
                    Metis is the creative AI studio for teams who build, iterate,
                    and ship intelligent products with confidence.
                  </p>
                  <div className="flex flex-wrap gap-4">
                    <Button
                      asChild
                      className="h-14 rounded-full bg-[#0066ff] px-8 text-lg text-white shadow-sm active:scale-[0.96] hover:bg-[#0066ff]/90"
                    >
                      <Link to={authenticated ? "/overview" : "/auth"}>
                        Start building with Metis
                        <ArrowRight className="size-5" />
                      </Link>
                    </Button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
                  <InlineMetric
                    label="Enterprise ready"
                    body="Secure, compliant, and built for scale."
                  />
                  <InlineMetric
                    label="Loved by forward teams"
                    body="Engineering, product, and ops teams ship faster."
                  />
                  <InlineMetric
                    label="AI you can trust"
                    body="Transparent reasoning. Consistent results. Real impact."
                  />
                </div>
              </div>
            </div>

            <footer className="mt-14 grid gap-10 border-t pt-10 lg:grid-cols-[0.26fr_0.74fr]">
              <div data-footer-col className="space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-full border bg-background">
                      <Sparkles className="size-4" />
                    </div>
                    <div className="text-[1.2rem] font-medium tracking-[0.3em]">
                      METIS
                    </div>
                  </div>
                  <p className="max-w-[18rem] text-base leading-8 text-muted-foreground">
                    The creative AI studio that helps teams build intelligent
                    products, operate with clarity, and move faster.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  All systems operational
                </div>
              </div>

              <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                {footerColumns.map((column) => (
                  <FooterColumn
                    key={column.title}
                    title={column.title}
                    links={column.links}
                  />
                ))}
              </div>
            </footer>
          </div>
        </section>
      </div>
    </div>
  )
}

function LandingNav({ authenticated }: { authenticated: boolean }) {
  return (
    <header
      data-nav
      className="metis-shell-surface sticky top-4 z-30 mx-auto mt-2 flex items-center justify-between gap-4 rounded-xl border px-6 py-4"
    >
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-md bg-[#0066ff]">
          <Sparkles className="size-5 text-white" />
        </div>
        <div className="text-[1.15rem] font-medium tracking-[0.32em]">
          METIS
        </div>
      </div>

      <nav className="hidden items-center gap-10 text-base text-muted-foreground lg:flex">
        <a href="#product">Product</a>
        <a href="#api">API</a>
        <a href="#resources">Resources</a>
        <a href="#resources">Company</a>
      </nav>

      <div className="flex items-center gap-3">
        <Button
          asChild
          variant="outline"
          className="h-10 rounded-full px-5 active:scale-[0.96]"
        >
          <Link to={authenticated ? "/overview" : "/auth"}>
            {authenticated ? "Open app" : "Sign in"}
          </Link>
        </Button>
        <Button
          asChild
          className="h-10 rounded-full bg-[#0066ff] px-5 text-white active:scale-[0.96] hover:bg-[#0066ff]/90"
        >
          <Link to={authenticated ? "/overview" : "/auth"}>Get started</Link>
        </Button>
      </div>
    </header>
  )
}

function HeroWorkspace() {
  return (
    <div
      data-hero-workspace
      className="relative mx-auto w-full max-w-[56rem] px-1 pt-2 lg:px-0"
    >
      <div
        data-orb
        className="metis-orb left-[12%] top-[-4%] h-[18rem] w-[18rem] bg-[#0066ff]/[0.04]"
      />
      <div
        data-orb
        className="metis-orb bottom-[10%] right-[12%] h-[15rem] w-[15rem] bg-[#0a0a0a]/[0.03]"
      />
      <div className="absolute inset-x-[8%] top-[4.75rem] bottom-[5.75rem] rounded-2xl border bg-white/50 shadow-sm" />

      <div className="relative z-20 rounded-xl border bg-background px-4 py-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[auto_auto_1fr]">
          <div className="rounded-full border bg-muted px-4 py-3 text-sm font-medium">
            Current project
          </div>
          <div className="rounded-full border bg-muted px-4 py-3 text-sm">
            Product Launch
          </div>
          <div className="rounded-full border bg-muted px-5 py-3 text-sm text-muted-foreground">
            Search agents, tools, knowledge bases, runs
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-5 rounded-2xl border bg-background p-5 shadow-sm">
        <div className="grid gap-5 lg:grid-cols-[11.5rem_1fr]">
          <div className="rounded-xl border bg-muted px-4 py-5 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex size-8 items-center justify-center rounded-full border bg-background">
                <Sparkles className="size-4" />
              </div>
              <div>
                <div className="metis-kicker">Metis</div>
                <div className="text-base font-medium tracking-[-0.03em]">
                  Workspace
                </div>
              </div>
            </div>
            <div className="grid gap-1.5 text-sm text-muted-foreground">
              {[
                "Overview",
                "Agents",
                "Tools",
                "Knowledge Bases",
                "Runs",
                "Conversations",
                "Project Settings",
                "Organizations",
              ].map((item, index) => (
                <div
                  key={item}
                  className={`rounded-full px-4 py-3 ${
                    index === 0 ? "bg-[#0066ff] text-white" : ""
                  }`}
                >
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border bg-muted p-5 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <Compass className="size-5" />
              <div className="text-2xl font-medium tracking-[-0.05em]">
                Overview
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              {[
                ["Run success", "96%", "bg-[#0066ff]"],
                ["Active agents", "24", "bg-[#0a0a0a]"],
                ["Runs", "1,429", "bg-muted-foreground"],
                ["Knowledge bases", "18", "bg-muted-foreground"],
              ].map(([label, value, tone]) => (
                <div
                  key={label}
                  className="rounded-lg border bg-background p-4 shadow-sm"
                >
                  <div className="metis-kicker">{label}</div>
                  <div className="mt-3 text-2xl font-semibold tracking-[-0.06em]">
                    {value}
                  </div>
                  <div className={`mt-4 h-1.5 w-16 rounded-full ${tone}`} />
                </div>
              ))}
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-[0.44fr_0.56fr]">
              <div className="rounded-lg border bg-background p-5 shadow-sm">
                <div className="mb-4 text-lg font-medium tracking-[-0.03em]">
                  Recent activity
                </div>
                <div className="grid gap-3 text-sm leading-7 text-muted-foreground">
                  {[
                    "new-agent completed a run",
                    "Design Research KB updated",
                    "Brand Voice agent created",
                    "Competitor scan completed",
                  ].map((item, index) => (
                    <div key={item} className="flex items-start gap-3">
                      <span
                        className={`mt-2 size-2 rounded-full ${
                          index === 0
                            ? "bg-emerald-500"
                            : index === 1
                              ? "bg-[#0066ff]"
                              : index === 2
                                ? "bg-muted-foreground"
                                : "bg-muted-foreground"
                        }`}
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border bg-background p-5 shadow-sm">
                <div className="mb-4 text-lg font-medium tracking-[-0.03em]">
                  Agent in focus
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xl font-medium tracking-[-0.05em]">
                      Brand Strategist
                    </div>
                    <div className="rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700">
                      Live
                    </div>
                  </div>
                  <p className="max-w-[18rem] text-sm leading-7 text-muted-foreground">
                    Analyzes market signals and helps shape positioning that
                    resonates.
                  </p>
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    {[
                      ["Runs", "340"],
                      ["Success rate", "98%"],
                      ["Tools", "6"],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <div className="metis-kicker">{label}</div>
                        <div className="mt-2 text-xl font-semibold tracking-[-0.05em]">
                          {value}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="inline-flex rounded-full bg-[#0066ff] px-4 py-3 text-sm font-medium text-white shadow-sm">
                    Open agent
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-20 -mt-6 px-6 md:px-10">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <div className="flex min-h-12 min-w-[14rem] items-center gap-4 rounded-xl border bg-background px-4 py-4 shadow-sm">
            <div className="flex size-10 items-center justify-center rounded-full bg-muted">
              <Braces className="size-5" />
            </div>
            <div>
              <div className="text-base font-medium">Attach tools</div>
              <div className="text-sm text-muted-foreground">12 available</div>
            </div>
          </div>

          <div className="flex min-h-12 min-w-[15rem] items-center gap-4 rounded-xl border bg-background px-4 py-4 shadow-sm">
            <div className="flex size-10 items-center justify-center rounded-full bg-muted">
              <BookOpen className="size-5" />
            </div>
            <div>
              <div className="text-base font-medium">Search knowledge</div>
              <div className="text-sm text-muted-foreground">
                Across 18 bases
              </div>
            </div>
          </div>

          <div className="flex min-h-12 min-w-[16rem] items-center gap-4 rounded-xl border bg-[#0066ff]/5 px-5 py-5 shadow-sm">
            <div className="flex size-10 items-center justify-center rounded-full bg-background">
              <Braces className="size-5" />
            </div>
            <div>
              <div className="metis-kicker text-[0.65rem]">Run agent</div>
              <div className="text-xl font-medium tracking-[-0.04em]">
                new-agent
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function ProductFlow() {
  return (
    <div data-product-flow className="space-y-8">
      <div className="grid auto-rows-auto grid-flow-dense items-start gap-6 xl:grid-cols-2">
        <div
          data-story-card
          className="rounded-xl border bg-muted p-6 shadow-sm"
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="metis-kicker text-[0.95rem] tracking-[0.12em] text-[#0066ff]">
                01
              </div>
              <div className="text-[1.85rem] font-medium tracking-[-0.05em]">
                Design intelligent agents
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="rounded-full bg-background px-4 py-2 text-sm shadow-sm">
                Save draft
              </div>
              <div className="rounded-full bg-muted px-4 py-2 text-sm shadow-sm">
                Unpublish
              </div>
            </div>
          </div>
          <div className="mb-4 flex items-center gap-5 border-b pb-3 text-sm text-muted-foreground">
            <span className="border-b border-[#0066ff] pb-2 text-foreground">
              Configuration
            </span>
            <span>Tools</span>
            <span>Triggers</span>
            <span>Usage</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-[0.48fr_0.52fr]">
            <div className="grid gap-3">
              <div className="rounded-lg border bg-background px-4 py-4">
                <div className="metis-kicker">Agent editor</div>
                <div className="mt-2 text-xl font-medium tracking-[-0.04em]">
                  Research Analyst
                </div>
              </div>
              <div className="rounded-lg border bg-background px-4 py-4">
                <div className="metis-kicker">Model</div>
                <div className="mt-2 text-lg font-medium tracking-[-0.04em]">
                  Claude Sonnet 4.6
                </div>
              </div>
            </div>
            <div className="rounded-lg border bg-background px-4 py-4">
              <div className="metis-kicker">Instructions</div>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                Break down complex topics, find credible sources, and summarize
                insights with clear citations.
              </p>
            </div>
          </div>
        </div>

        <div
          data-story-card
          className="rounded-xl border bg-muted p-6 shadow-sm"
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="metis-kicker text-[0.95rem] tracking-[0.12em] text-[#0066ff]">
                02
              </div>
              <div>
                <div className="metis-kicker">Tools</div>
                <div className="text-[1.8rem] font-medium tracking-[-0.04em]">
                  Tool builder
                </div>
              </div>
            </div>
            <div className="rounded-full bg-background px-4 py-2 text-sm shadow-sm">
              Create tool
            </div>
          </div>
          <div className="grid gap-3">
            {[
              {
                label: "Web Search",
                body: "Search the web for real-time information",
                active: true,
              },
              {
                label: "Data Extractor",
                body: "Extract fields from documents and pages",
                active: true,
              },
              {
                label: "Report Generator",
                body: "Create formatted reports from findings",
                active: false,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="grid grid-cols-[1fr_auto] items-center gap-4 rounded-lg border bg-background px-4 py-4 shadow-sm"
              >
                <div>
                  <div className="text-sm font-medium">{item.label}</div>
                  <div className="mt-1 text-xs leading-6 text-muted-foreground">
                    {item.body}
                  </div>
                </div>
                <div
                  className={`h-5 w-9 rounded-full ${
                    item.active ? "bg-[#0066ff]" : "bg-black/10"
                  }`}
                />
              </div>
            ))}
          </div>
        </div>

        <div
          data-story-card
          className="rounded-xl border bg-muted p-5 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="metis-kicker text-[0.95rem] tracking-[0.12em] text-[#0066ff]">
                03
              </div>
              <div>
                <div className="metis-kicker">Knowledge</div>
                <div className="text-[1.45rem] font-medium tracking-[-0.04em]">
                  Ground in your knowledge
                </div>
              </div>
            </div>
            <div className="rounded-full bg-background px-4 py-2 text-sm shadow-sm">
              Attach
            </div>
          </div>
          <div className="grid gap-3">
            {[
              {
                label: "Product Docs",
                meta: "245 files · updated 2d ago",
                attached: true,
              },
              {
                label: "Market Research",
                meta: "128 files · updated 5d ago",
                attached: true,
              },
              {
                label: "Internal Wiki",
                meta: "89 files · updated 7d ago",
                attached: false,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-lg border bg-background px-4 py-3 shadow-sm"
              >
                <div>
                  <div className="text-sm font-medium">{item.label}</div>
                  <div className="text-xs text-muted-foreground">
                    {item.meta}
                  </div>
                </div>
                <div
                  className={`size-5 rounded-full border ${
                    item.attached ? "bg-[#0066ff]" : "bg-background"
                  }`}
                />
              </div>
            ))}
          </div>
        </div>

        <div
          data-story-card
          className="rounded-xl border bg-muted p-5 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="metis-kicker text-[0.95rem] tracking-[0.12em] text-[#0066ff]">
                04
              </div>
              <div className="text-[1.45rem] font-medium tracking-[-0.04em]">
                Run, learn, improve
              </div>
            </div>
            <div className="text-sm text-muted-foreground">View all</div>
          </div>
          <div className="grid gap-2.5">
            {[
              ["Completed", "Research quarterly trends", "12.4s"],
              ["Completed", "Analyze competitor positioning", "8.7s"],
              ["Failed", "Deep market scan", "--"],
            ].map(([status, label, duration]) => (
              <div
                key={label}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-lg border bg-background px-3 py-3 text-sm shadow-sm"
              >
                <div
                  className={`rounded-full px-3 py-1 text-xs ${
                    status === "Failed"
                      ? "bg-red-50 text-red-700"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {status}
                </div>
                <span className="text-muted-foreground">{label}</span>
                <span className="text-muted-foreground">{duration}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 border-t pt-8 text-muted-foreground sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["10x", "Faster research and analysis", "bg-[#0066ff]/10"],
          ["100+", "Tools and integrations at your fingertips", "bg-[#0a0a0a]/5"],
          ["Enterprise-grade", "Security, privacy, and access controls", "bg-[#0a0a0a]/5"],
          ["Built for teams", "Collaborate, share, and scale with ease", "bg-[#0066ff]/10"],
        ].map(([value, label, tone]) => (
          <div key={value} className="flex items-center gap-4">
            <div
              className={`flex size-12 items-center justify-center rounded-full ${tone}`}
            />
            <div>
              <div className="text-2xl font-medium tracking-[-0.05em] text-foreground">
                {value}
              </div>
              <div className="max-w-[11rem] text-sm leading-7">{label}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ApiSurface() {
  return (
    <div data-api-surface className="space-y-8 self-start">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((item) => (
          <div
            key={item.label}
            data-stat-pill
            className="space-y-3 border-l pl-5 first:border-l-0 first:pl-0"
          >
            <div className={`text-[3.25rem] leading-none tracking-[-0.07em] ${item.tone}`}>
              {item.value}
            </div>
            <div className="text-base text-muted-foreground">{item.label}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-muted px-5 py-5 shadow-sm">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-3">
            <div className="rounded-full border bg-background px-5 py-3 text-sm font-medium">
              Native API
            </div>
            <div className="rounded-full border bg-muted px-5 py-3 text-sm text-muted-foreground">
              OpenAI Compatible
            </div>
          </div>
          <div className="rounded-full border bg-muted px-4 py-2 text-xs tracking-[0.16em] text-[#0066ff]">
            HTTPS · REST · JSON
          </div>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[0.27fr_0.73fr]">
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="metis-kicker">Built for developers</div>
              <h3 className="max-w-[10ch] text-[2.2rem] font-medium tracking-[-0.06em] text-foreground">
                Native control or OpenAI-compatible speed.
              </h3>
              <p className="max-w-[18rem] text-base leading-7 text-muted-foreground">
                Use the native trigger route when you want agent-specific
                params, or plug into the OpenAI-compatible endpoint for faster
                adoption.
              </p>
            </div>

            <div className="grid gap-4">
              <InlineTrust
                icon={Braces}
                title="Project API key auth"
                body="Call published agents with Bearer PROJECT_ID:API_KEY."
              />
              <InlineTrust
                icon={Cloud}
                title="Same backend, two contracts"
                body="Choose the route shape that fits your stack."
              />
            </div>

            <a
              className="inline-flex items-center gap-3 text-base font-medium text-[#0066ff]"
              href="#resources"
            >
              View full API reference
              <ArrowRight className="size-4" />
            </a>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <ApiPanel
              title="Native trigger endpoint"
              endpoint="POST /api/v1/agents/:id/trigger"
              payload={[
                'curl -X POST "$BASE_URL/api/v1/agents/agent_123/trigger" \\',
                '  -H "Authorization: Bearer PROJECT_ID:API_KEY" \\',
                '  -H "Content-Type: application/json" \\',
                '  -d \'{"message":{"role":"user","content":"Summarize the latest ticket."},',
                '       "params":{"ticket_id":"t_1024"}}\'',
              ]}
              tags={["Queues agent run", "Returns run_id", "Supports params"]}
            />
            <ApiPanel
              title="OpenAI compatible"
              endpoint="POST /api/v1/chat/completions"
              payload={[
                'curl -X POST "$BASE_URL/api/v1/chat/completions" \\',
                '  -H "Authorization: Bearer PROJECT_ID:API_KEY" \\',
                '  -H "Content-Type: application/json" \\',
                '  -d \'{"model":"Support Agent","messages":[{"role":"user","content":"Summarize the latest ticket."}],',
                '       "stream":false}\'',
              ]}
              tags={[
                "Agent name or id",
                "Supports stream",
                "OpenAI SDK friendly",
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function ApiPanel({
  title,
  endpoint,
  payload,
  tags,
}: {
  title: string
  endpoint: string
  payload: string[]
  tags: string[]
}) {
  return (
    <div
      data-api-card
      className="rounded-xl border bg-background p-4 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-base font-medium tracking-[-0.03em]">{title}</div>
        <div className="rounded-full border bg-muted px-3 py-2 text-xs text-[#0066ff]">
          {endpoint}
        </div>
      </div>
      <div className="rounded-lg bg-[#0a0a0a] px-4 py-4 font-mono text-[0.74rem] leading-6 text-[#e5e5e5]">
        {payload.map((line) => (
          <div key={line}>{line}</div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
        {tags.map((tag) => (
          <div
            key={tag}
            className="rounded-full border bg-muted px-3 py-2"
          >
            {tag}
          </div>
        ))}
      </div>
    </div>
  )
}

function InlineTrust({
  icon: Icon,
  title,
  body,
}: {
  icon: typeof ShieldCheck
  title: string
  body: string
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex size-10 items-center justify-center rounded-full border bg-muted shadow-sm">
        <Icon className="size-5" />
      </div>
      <div>
        <div className="text-base font-medium tracking-[-0.03em]">{title}</div>
        <div className="text-sm leading-7 text-muted-foreground">{body}</div>
      </div>
    </div>
  )
}

function InlineMetric({ label, body }: { label: string; body: string }) {
  return (
    <div className="border-l pl-4">
      <div className="text-[1.15rem] font-medium tracking-[-0.03em]">{label}</div>
      <div className="mt-2 text-sm leading-7 text-muted-foreground">{body}</div>
    </div>
  )
}

function FooterColumn({
  title,
  links,
}: {
  title: string
  links: string[]
}) {
  return (
    <div data-footer-col className="space-y-4">
      <div className="metis-kicker">{title}</div>
      <div className="grid gap-3 text-muted-foreground">
        {links.map((link) => (
          <div key={link} className="text-base">
            {link}
          </div>
        ))}
      </div>
    </div>
  )
}
