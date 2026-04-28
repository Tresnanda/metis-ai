import { NavLink, Outlet, useLocation } from "react-router-dom"
import { Bell, LogOut, Menu, Search, Sparkles } from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { ProjectSwitcher } from "@/components/layout/project-switcher"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { secondaryNav, mainNav } from "@/data/mock"
import { useMetisSession } from "@/lib/metis-session"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"

function resolveTitle(pathname: string) {
  if (pathname.startsWith("/agents")) return pathname === "/agents" ? "Agents" : "Agent editor"
  if (pathname.startsWith("/tools")) return pathname === "/tools" ? "Tools" : "Tool editor"
  if (pathname.startsWith("/knowledge-bases")) return pathname === "/knowledge-bases" ? "Knowledge Bases" : "Knowledge base"
  if (pathname.startsWith("/runs")) return pathname === "/runs" ? "Runs" : "Run detail"
  if (pathname.startsWith("/conversations")) return pathname === "/conversations" ? "Conversations" : "Conversation"
  if (pathname.startsWith("/project-settings")) return "Project Settings"
  if (pathname.startsWith("/organizations")) return "Organizations"
  if (pathname.startsWith("/projects")) return "Projects"
  return "Overview"
}

export function AppShell() {
  const location = useLocation()
  const isMobile = useIsMobile()
  const { session, clearSession } = useMetisSession()
  const title = resolveTitle(location.pathname)

  const navItems = [...mainNav, ...secondaryNav]

  const SidebarNav = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-center border-b border-white/10">
        <div className="flex size-9 items-center justify-center rounded-md bg-[#0066ff]">
          <Sparkles className="size-4 text-white" />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-4">
        <ul className="flex flex-col items-center gap-1 px-2">
          {navItems.map((item) => {
            const isActive =
              location.pathname === item.path ||
              location.pathname.startsWith(item.path + "/")
            return (
              <li key={item.label} className="w-full">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <NavLink
                      to={item.path}
                      className={cn(
                        "flex size-11 items-center justify-center rounded-md transition-colors",
                        isActive
                          ? "bg-white/10 text-[#0066ff]"
                          : "text-white/50 hover:bg-white/5 hover:text-white"
                      )}
                    >
                      <item.icon className="size-5" strokeWidth={isActive ? 2.5 : 1.5} />
                    </NavLink>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="text-xs">
                    {item.label}
                  </TooltipContent>
                </Tooltip>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="flex shrink-0 flex-col items-center gap-3 border-t border-white/10 py-4">
        <Avatar className="size-8 border border-white/10 bg-white/10">
          <AvatarFallback className="text-[10px] font-medium text-white">
            {session.projectId
              ? session.projectId.slice(0, 2).toUpperCase()
              : "MT"}
          </AvatarFallback>
        </Avatar>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-9 text-white/50 hover:bg-white/5 hover:text-white"
              onClick={clearSession}
            >
              <LogOut className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right" className="text-xs">
            Sign out
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  )

  return (
    <TooltipProvider delayDuration={100}>
      <div className="metis-page flex min-h-svh">
        {/* Desktop sidebar */}
        {!isMobile && (
          <aside className="fixed left-0 top-0 z-50 flex h-svh w-16 flex-col bg-[#0a0a0a]">
            <SidebarNav />
          </aside>
        )}

        {/* Mobile header with sheet */}
        {isMobile && (
          <header className="fixed top-0 right-0 left-0 z-50 flex h-14 items-center gap-3 border-b bg-background px-4">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="size-9 -ml-1">
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-16 bg-[#0a0a0a] p-0">
                <SidebarNav />
              </SheetContent>
            </Sheet>
            <div className="min-w-0 flex-1">
              <div className="metis-heading truncate text-lg">{title}</div>
            </div>
            <ProjectSwitcher />
          </header>
        )}

        {/* Main area */}
        <main className={cn("flex-1 min-w-0", !isMobile && "ml-16")}>
          {/* Desktop header */}
          {!isMobile && (
            <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b bg-background px-6">
              <div className="min-w-0 flex-1">
                <div className="metis-kicker">Metis Workspace</div>
                <div className="metis-heading text-xl">{title}</div>
              </div>

              <div className="hidden max-w-sm flex-1 lg:block">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="h-10 rounded-md border bg-muted pl-10 shadow-none"
                    placeholder="Search agents, tools, knowledge bases, runs..."
                  />
                </div>
              </div>

              <ProjectSwitcher />

              <Button
                variant="ghost"
                size="icon"
                className="size-9 rounded-md text-muted-foreground hover:text-foreground"
              >
                <Bell className="size-5" />
              </Button>
            </header>
          )}

          <div className={cn("p-4 md:p-6", isMobile && "pt-[4.5rem]")}>
            <Outlet />
          </div>
        </main>
      </div>
    </TooltipProvider>
  )
}
