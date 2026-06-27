import { Layout } from "@/components/Layout";
import { WorkflowStepper, steps } from "@/components/WorkflowStepper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Compass, Shield, Sparkles } from "lucide-react";
import { motion } from "motion/react";

export default function WorkflowPage() {
  return (
    <Layout>
      <div className="space-y-12 p-2 max-w-7xl mx-auto pb-12">
        {/* Banner Hero */}
        <motion.div
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="relative overflow-hidden rounded-3xl border border-border/40 bg-gradient-to-br from-card via-card/75 to-background p-8 md:p-12 shadow-xl backdrop-blur-md"
        >
          {/* Decorative gradients */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute top-0 right-0 w-[400px] h-[250px] bg-primary/10 rounded-full blur-[100px] animate-pulse" />
            <div className="absolute bottom-0 left-0 w-[300px] h-[200px] bg-accent/5 rounded-full blur-[80px]" />
          </div>

          <div className="max-w-3xl space-y-6 relative z-10">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span className="text-[10px] uppercase tracking-widest font-extrabold text-muted-foreground/70">
                Cognitive Operations Control
              </span>
            </div>
            <h1 className="text-3xl md:text-5xl font-black font-display tracking-tight text-foreground">
              Candidate Pipeline <br />
              <span className="bg-gradient-to-r from-primary via-primary/95 to-accent bg-clip-text text-transparent">
                Workflow Environment
              </span>
            </h1>
            <p className="text-sm md:text-base text-muted-foreground leading-relaxed">
              Unlock recruitment efficiency through our fully automated agent network.
              Upload resumes, analyze positions, score qualifications, rank matches, and execute search queries within a single cognitive environment.
            </p>
          </div>
        </motion.div>

        {/* Stepper Grid Container */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 px-1 select-none">
              Platform Stepper Navigation
            </h2>
          </div>
          <WorkflowStepper layout="horizontal" showDescription={false} />
        </div>

        {/* Workflow Details List */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pt-4">
          {/* Main List */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 px-1 select-none">
              Detailed Workflow Stages
            </h2>
            <div className="space-y-4">
              {steps.map((item, i) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.url}
                    initial={{ opacity: 0, x: -15 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.4 }}
                  >
                    <Card className="border-border/40 bg-gradient-to-r from-card/85 to-card/35 hover:border-primary/20 transition-all duration-300 shadow-sm relative overflow-hidden group">
                      {/* Left vertical colored highlight indicator */}
                      <div
                        className="absolute left-0 top-0 bottom-0 w-[4px] opacity-60 group-hover:opacity-100 transition-opacity"
                        style={{ background: item.color }}
                      />

                      <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pl-8">
                        <div className="flex items-start gap-4">
                          <div
                            className="p-2.5 rounded-xl shrink-0 mt-0.5"
                            style={{
                              background: `${item.color}15`,
                              border: `1px solid ${item.color}25`,
                            }}
                          >
                            <Icon className="h-5 w-5" style={{ color: item.color }} />
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="text-[10px] font-bold font-mono"
                                style={{ color: item.color }}
                              >
                                {item.step}
                              </span>
                              <h3 className="font-extrabold text-sm text-foreground tracking-tight">
                                {item.title}
                              </h3>
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <Button
                          asChild
                          variant="ghost"
                          className="text-xs font-semibold gap-1.5 self-start sm:self-center text-muted-foreground group-hover:text-primary transition-colors"
                        >
                          <Link to={item.url}>
                            <span>Launch Stage</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Right sidebar details */}
          <div className="space-y-6">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 px-1 select-none">
              Workflow Diagnostics
            </h2>

            <Card className="border-border/40 bg-gradient-to-b from-card/80 to-card/35 shadow-sm backdrop-blur-md">
              <CardHeader className="border-b border-border/10 pb-4">
                <CardTitle className="text-xs uppercase tracking-wider font-extrabold text-foreground flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span>Cognitive Intelligence</span>
                </CardTitle>
                <CardDescription className="text-[10px] text-muted-foreground/60">
                  Real-time agent routing stats
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-center justify-between text-xs border-b border-border/10 pb-2">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Compass className="h-3.5 w-3.5 text-primary" />
                    Routing Accuracy
                  </span>
                  <span className="font-bold text-foreground">99.8%</span>
                </div>
                <div className="flex items-center justify-between text-xs border-b border-border/10 pb-2">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Shield className="h-3.5 w-3.5 text-emerald-500" />
                    Security Protocol
                  </span>
                  <span className="font-bold text-emerald-500">Active</span>
                </div>
                <p className="text-[11px] text-muted-foreground/80 leading-relaxed pt-2">
                  ZiuroHire AI routes candidate intelligence dynamically across parser agents, evaluation logs, and natural query networks to optimize sourcing.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}
