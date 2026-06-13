import { ComponentProps } from "solid-js"

export const Mark = (props: { class?: string }) => {
  return (
    <svg
      data-component="logo-mark"
      classList={{ [props.class ?? ""]: !!props.class }}
      viewBox="0 0 16 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        data-slot="logo-mark-frame"
        fill-rule="evenodd"
        clip-rule="evenodd"
        d="M0 0H16V20H0V0ZM2 2V18H14V2H2Z"
        fill="var(--icon-strong-base)"
      />
      <path data-slot="logo-mark-z" d="M4 5H12V7H7L12 13V15H4V13H9L4 7V5Z" fill="var(--icon-weak-base)" />
    </svg>
  )
}

export const Splash = (props: Pick<ComponentProps<"svg">, "ref" | "class">) => {
  return (
    <svg
      ref={props.ref}
      data-component="logo-splash"
      classList={{ [props.class ?? ""]: !!props.class }}
      viewBox="0 0 80 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        data-slot="logo-splash-frame"
        fill-rule="evenodd"
        clip-rule="evenodd"
        d="M0 0H80V100H0V0ZM10 10V90H70V10H10Z"
        fill="var(--icon-strong-base)"
      />
      <path data-slot="logo-splash-z" d="M22 28H58V36H36L58 64V72H22V64H44L22 36V28Z" fill="var(--icon-base)" />
    </svg>
  )
}

export const Logo = (props: { class?: string }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 234 42"
      fill="none"
      classList={{ [props.class ?? ""]: !!props.class }}
    >
      <g>
        <path
          fill-rule="evenodd"
          clip-rule="evenodd"
          d="M0 6H24V36H0V6ZM3 9V33H21V9H3Z"
          fill="var(--icon-strong-base)"
        />
        <path d="M6 14H18V17H10L18 25V28H6V25H14L6 17V14Z" fill="var(--icon-weak-base)" />
        <text
          x="34"
          y="28"
          fill="var(--icon-strong-base)"
          font-size="18"
          font-weight="700"
          font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, monospace"
          letter-spacing="1.4"
        >
          ZAPFIX
        </text>
      </g>
    </svg>
  )
}
