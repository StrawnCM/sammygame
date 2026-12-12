export function MainMenuBackground() {
  return (
    <div className="menu-background" aria-hidden="true">
      <div className="background-nebula background-nebula-left" />
      <div className="background-nebula background-nebula-right" />
      <div className="background-planet" />
      <div className="background-castle">
        <span />
        <span />
        <span />
      </div>
      <div className="background-cone" />
      <div className="background-scoop background-scoop-pink" />
      <div className="background-scoop background-scoop-blue" />
      <div className="background-sprinkles">
        {Array.from({ length: 18 }).map((_, index) => (
          <span key={index} />
        ))}
      </div>
    </div>
  )
}
