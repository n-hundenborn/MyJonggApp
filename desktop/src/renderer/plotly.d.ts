declare module 'plotly.js-dist-min' {
  interface ImageOptions {
    readonly format: 'png' | 'svg' | 'jpeg' | 'webp'
    readonly width?: number
    readonly height?: number
  }

  interface PlotlyRuntime {
    newPlot(
      element: HTMLElement,
      data: readonly object[],
      layout: object,
      config: Readonly<Record<string, unknown>>,
    ): Promise<unknown>
    react(
      element: HTMLElement,
      data: readonly object[],
      layout: object,
      config: Readonly<Record<string, unknown>>,
    ): Promise<unknown>
    purge(element: HTMLElement): void
    toImage(element: HTMLElement, options: ImageOptions): Promise<string>
  }

  const Plotly: PlotlyRuntime
  export default Plotly
}
