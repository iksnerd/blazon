/**
 * What a filled accent control (a button, the active tab) adds when the brand sets the `accentGradient` role. The flat accent stays under it, so
 * a brand without the role is drawn as before: `background-image: var(--blazon-accent-gradient)` with the variable unset is invalid at computed-value
 * time, which is `none`, and the same holds for the hover layer. The hover is a veil over the gradient, because a color change under an image is not seen.
 */
export const ACCENT_GRADIENT_FILL = 'bg-(image:--blazon-accent-gradient)';
export const ACCENT_GRADIENT_HOVER = 'hover:[background-image:linear-gradient(rgb(0_0_0/0.1),rgb(0_0_0/0.1)),var(--blazon-accent-gradient)]';
