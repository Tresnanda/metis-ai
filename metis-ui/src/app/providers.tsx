import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { TooltipProvider } from "@/components/ui/tooltip"
import { MetisSessionProvider } from "@/lib/metis-session"

const queryClient = new QueryClient()

type AppProvidersProps = {
  children: React.ReactNode
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <MetisSessionProvider>
        <TooltipProvider>{children}</TooltipProvider>
      </MetisSessionProvider>
    </QueryClientProvider>
  )
}
