type PlaceholderPageProps = {
  title: string
  description: string
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div className="metis-panel flex flex-col gap-4 p-6">
      <div>
        <div className="metis-kicker">Unavailable</div>
        <h1 className="metis-heading text-3xl">{title}</h1>
      </div>
      <div className="metis-panel-soft p-5 text-sm leading-relaxed text-muted-foreground">
        {description}
      </div>
    </div>
  )
}
