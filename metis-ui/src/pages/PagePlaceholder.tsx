type PagePlaceholderProps = {
  title: string
  description: string
}

export function PagePlaceholder({ title, description }: PagePlaceholderProps) {
  return (
    <section className="page-placeholder surface">
      <p className="page-placeholder__eyebrow">Route placeholder</p>
      <h2 className="page-placeholder__title">{title}</h2>
      <p className="page-placeholder__copy">{description}</p>
    </section>
  )
}
