import { hexOf } from './colors.js';
import { dp } from './dimensions.js';
import { typeName } from './names.js';
import type { Plan } from './plan.js';

const HEADER = '// Written by blazon.platform-tokens from brand.json. Do not edit: build again instead.';

/** Jetpack Compose: Colors.kt with an object of Color values and, when a dark context changes a color, a second one with every color; Dimens.kt with Dp values */
export function composeFiles(plan: Plan): Map<string, string> {
  const files = new Map<string, string>();
  const colorOf = (c: Plan['colors'][number]['light']) => `Color(0x${hexOf(c, true)})`;
  if (plan.colors.length) {
    const night = plan.colors.filter((c) => c.dark);
    const colors = typeName(plan.prefix, 'Colors');
    const out = [
      HEADER,
      'package blazon.tokens',
      '',
      'import androidx.compose.ui.graphics.Color',
      '',
      `object ${colors} {`,
      ...plan.colors.map((c) => `    val ${c.kotlin} = ${colorOf(c.light)}`),
      '}',
    ];
    if (night.length)
      out.push(
        '',
        `/** Every color for the dark appearance: the dark context's value where it sets one, else the value in ${colors}. Swap the whole object. */`,
        `object ${typeName(plan.prefix, 'DarkColors')} {`,
        ...plan.colors.map((c) => `    val ${c.kotlin} = ${colorOf(c.dark ?? c.light)}`),
        '}',
      );
    files.set('compose/Colors.kt', `${out.join('\n')}\n`);
  }
  if (plan.dimensions.length) {
    const out = [
      HEADER,
      'package blazon.tokens',
      '',
      'import androidx.compose.ui.unit.Dp',
      'import androidx.compose.ui.unit.dp',
      '',
      '// px tokens are dp 1:1; rem tokens are 16 dp to the rem.',
      `object ${typeName(plan.prefix, 'Dimens')} {`,
      ...plan.dimensions.map((d) => `    val ${d.kotlin}: Dp = ${dp(d.dp)}.dp`),
      '}',
    ];
    files.set('compose/Dimens.kt', `${out.join('\n')}\n`);
  }
  const typography = typographyFile(plan);
  if (typography) files.set('compose/Typography.kt', typography);
  const gradients = gradientsFile(plan);
  if (gradients) files.set('compose/Gradients.kt', gradients);
  const motion = motionFile(plan);
  if (motion) files.set('compose/Motion.kt', motion);
  return files;
}

const COMPOSE_FAMILY: Record<string, string> = { serif: 'Serif', 'sans-serif': 'SansSerif', monospace: 'Monospace', 'ui-monospace': 'Monospace', cursive: 'Cursive' };

const kotlinString = (text: string): string => `"${text.replace(/[\\"$]/g, '\\$&')}"`;

/**
 * Typography.kt: the family names as constants, a FontFamily for each that the app sets (the brand names a font and ships no file), the weights, and a
 * TextStyle for each text style. Size and line height are sp, so they follow the user's font setting. Letter spacing is em where the token is em
 * (it stays proportional to the size) and sp where it is px. A style is a getter, so it reads the FontFamily the app set when it is used.
 */
function typographyFile(plan: Plan): string | undefined {
  if (!plan.families.length && !plan.weights.length && !plan.types.length) return undefined;
  const em = plan.types.some((t) => t.spacing && 'em' in t.spacing);
  const out = [
    HEADER,
    'package blazon.tokens',
    '',
    ...(plan.types.length ? ['import androidx.compose.ui.text.TextStyle'] : []),
    ...(plan.families.length ? ['import androidx.compose.ui.text.font.FontFamily'] : []),
    ...(plan.weights.length || plan.types.some((t) => t.weight !== undefined) ? ['import androidx.compose.ui.text.font.FontWeight'] : []),
    ...(em ? ['import androidx.compose.ui.unit.em'] : []),
    ...(plan.types.length ? ['import androidx.compose.ui.unit.sp'] : []),
  ];
  if (plan.families.length)
    out.push(
      '',
      '/** The font family names in the brand. The brand names a font and ships no file: bundle the font files in your app. */',
      `object ${typeName(plan.prefix, 'FontNames')} {`,
      ...plan.families.map((f) => `    const val ${f.kotlin} = ${kotlinString(f.name)}`),
      '}',
      '',
      '/** Set each one at startup to the family of the font files you bundle, such as FontFamily(Font(R.font.acme_sans)). Until then each is the generic face the brand falls back to. */',
      `object ${typeName(plan.prefix, 'Fonts')} {`,
      ...plan.families.map((f) => `    var ${f.kotlin}: FontFamily = FontFamily.${COMPOSE_FAMILY[f.generic ?? ''] ?? 'Default'}`),
      '}',
    );
  if (plan.weights.length) out.push('', `object ${typeName(plan.prefix, 'FontWeights')} {`, ...plan.weights.map((w) => `    val ${w.kotlin} = FontWeight.W${w.weight}`), '}');
  if (plan.types.length) {
    const fonts = typeName(plan.prefix, 'Fonts');
    out.push('', '// Sizes and line heights are sp. A letter spacing in em stays in em, and one in px is sp.', `object ${typeName(plan.prefix, 'Typography')} {`);
    for (const t of plan.types) {
      const spacing = t.spacing ? ('em' in t.spacing ? `${num(t.spacing.em)}.em` : `${num(t.spacing.px)}.sp`) : undefined;
      out.push(
        `    val ${t.kotlin}: TextStyle get() = TextStyle(`,
        ...[
          t.family && `fontFamily = ${fonts}.${t.family.kotlin},`,
          `fontSize = ${dp(t.size)}.sp,`,
          t.weight !== undefined && `fontWeight = FontWeight.W${t.weight},`,
          spacing && `letterSpacing = ${spacing},`,
          t.lineHeight !== undefined && `lineHeight = ${dp(t.lineHeight)}.sp,`,
        ]
          .filter((line): line is string => typeof line === 'string')
          .map((line) => `        ${line}`),
        '    )',
      );
    }
    out.push('}');
  }
  return `${out.join('\n')}\n`;
}

/** A number as a Kotlin literal that a unary minus cannot reach into: negative ones are in parentheses */
const num = (n: number): string => (n < 0 ? `(${dp(n)})` : dp(n));

/** Gradients.kt: a Brush for each gradient token, from the left edge to the right (a DTCG gradient has stops and no angle), with the stops at their positions */
function gradientsFile(plan: Plan): string | undefined {
  if (!plan.gradients.length) return undefined;
  const stop = (s: Plan['gradients'][number]['stops'][number]) => `${dp(s.position)}f to Color(0x${hexOf(s.color, true)})`;
  const out = [
    HEADER,
    'package blazon.tokens',
    '',
    'import androidx.compose.ui.graphics.Brush',
    'import androidx.compose.ui.graphics.Color',
    '',
    '// Left to right across the size the Brush is drawn in.',
    `object ${typeName(plan.prefix, 'Gradients')} {`,
    ...plan.gradients.flatMap((g) => [`    val ${g.kotlin}: Brush = Brush.horizontalGradient(`, `        colorStops = arrayOf(${g.stops.map(stop).join(', ')}),`, '    )']),
    '}',
  ];
  return `${out.join('\n')}\n`;
}

/** Motion.kt: durations as Int milliseconds and easing curves as CubicBezierEasing, which a `tween(durationMillis, easing = ...)` takes as it is */
function motionFile(plan: Plan): string | undefined {
  if (!plan.durations.length && !plan.easings.length) return undefined;
  const out = [
    HEADER,
    'package blazon.tokens',
    '',
    ...(plan.easings.length ? ['import androidx.compose.animation.core.CubicBezierEasing', ''] : []),
    ...(plan.durations.length ? ['// Durations are milliseconds, the Int that tween(durationMillis = ...) takes.'] : []),
    `object ${typeName(plan.prefix, 'Motion')} {`,
    ...plan.durations.map((d) => `    const val ${d.kotlin}: Int = ${Math.round(d.ms)}`),
    ...plan.easings.map((e) => `    val ${e.kotlin} = CubicBezierEasing(${e.points.map((n) => `${dp(n)}f`).join(', ')})`),
    '}',
  ];
  return `${out.join('\n')}\n`;
}
