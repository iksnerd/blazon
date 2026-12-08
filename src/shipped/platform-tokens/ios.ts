import type { Rgba } from './colors.js';
import { dp } from './dimensions.js';
import { assetName, swiftFile, typeName } from './names.js';
import type { Plan, PlannedType } from './plan.js';

const HEADER = '// Written by blazon.platform-tokens from brand.json. Do not edit: build again instead.';

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
const INFO = { author: 'blazon', version: 1 };

const byteHex = (n: number): string => `0x${n.toString(16).padStart(2, '0').toUpperCase()}`;

/** An asset catalog entry: sRGB components as hex bytes and the alpha as a decimal, which Xcode and actool read */
const entry = (c: Rgba, dark = false) => ({
  idiom: 'universal',
  ...(dark && { appearances: [{ appearance: 'luminosity', value: 'dark' }] }),
  color: { 'color-space': 'srgb', components: { red: byteHex(c.red), green: byteHex(c.green), blue: byteHex(c.blue), alpha: (c.alpha / 255).toFixed(3) } },
});

const unit = (n: number): string => `${byteHex(n)} / 255`;
const srgb = (c: Rgba): string => `Color(.sRGB, red: ${unit(c.red)}, green: ${unit(c.green)}, blue: ${unit(c.blue)}, opacity: ${c.alpha === 255 ? '1' : unit(c.alpha)})`;
const rgba = (c: Rgba): string => `BlazonRGBA(red: ${unit(c.red)}, green: ${unit(c.green)}, blue: ${unit(c.blue)}, alpha: ${c.alpha === 255 ? '1' : unit(c.alpha)})`;

// A color that follows the appearance. UIColor and NSColor take a closure that runs each time the system draws; elsewhere (watchOS) the light value is used.
const DYNAMIC = `private struct BlazonRGBA {
    let red: Double
    let green: Double
    let blue: Double
    let alpha: Double
}

extension Color {
    /// A color that follows the system appearance: iOS 13 and later, macOS 10.15 and later.
    fileprivate init(blazonLight light: BlazonRGBA, dark: BlazonRGBA) {
        #if canImport(UIKit)
        self.init(UIColor { traits in
            let c = traits.userInterfaceStyle == .dark ? dark : light
            return UIColor(red: c.red, green: c.green, blue: c.blue, alpha: c.alpha)
        })
        #elseif canImport(AppKit)
        self.init(NSColor(name: nil) { appearance in
            let c = appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua ? dark : light
            return NSColor(srgbRed: c.red, green: c.green, blue: c.blue, alpha: c.alpha)
        })
        #else
        self.init(.sRGB, red: light.red, green: light.green, blue: light.blue, opacity: light.alpha)
        #endif
    }
}`;

/** iOS: BlazonTokens.swift (or <Prefix>Tokens.swift) with enums of SwiftUI Colors and CGFloat dimensions, and an asset catalog with a colorset for each color, with dark appearances */
export function iosFiles(plan: Plan): Map<string, string> {
  const files = new Map<string, string>();
  if (plan.colors.length) {
    files.set('ios/Colors.xcassets/Contents.json', json({ info: INFO }));
    for (const c of plan.colors)
      files.set(
        `ios/Colors.xcassets/${assetName(plan.prefix, c.swift)}.colorset/Contents.json`,
        json({ colors: [entry(c.light), ...(c.dark ? [entry(c.dark, true)] : [])], info: INFO }),
      );
  }
  if (!plan.colors.length && !plan.dimensions.length && !hasTypography(plan) && !hasMotion(plan)) return files;

  const dynamic = plan.colors.some((c) => c.dark);
  const out = [HEADER, 'import SwiftUI'];
  if (dynamic) out.push('#if canImport(UIKit)', 'import UIKit', '#elseif canImport(AppKit)', 'import AppKit', '#endif');
  if (plan.colors.length)
    out.push(
      '',
      `public enum ${typeName(plan.prefix, 'Colors')} {`,
      ...plan.colors.map((c) => `    public static let ${c.swift} = ${c.dark ? `Color(blazonLight: ${rgba(c.light)}, dark: ${rgba(c.dark)})` : srgb(c.light)}`),
      '}',
    );
  if (plan.dimensions.length)
    out.push(
      '',
      '// px tokens are points 1:1; rem tokens are 16 points to the rem.',
      `public enum ${typeName(plan.prefix, 'Dimensions')} {`,
      ...plan.dimensions.map((d) => `    public static let ${d.swift}: CGFloat = ${dp(d.dp)}`),
      '}',
    );
  out.push(...typographyLines(plan), ...motionLines(plan));
  if (dynamic) out.push('', DYNAMIC);
  files.set(`ios/${swiftFile(plan.prefix)}`, `${out.join('\n')}\n`);
  return files;
}

const hasMotion = (plan: Plan): boolean => plan.gradients.length + plan.durations.length + plan.easings.length > 0;

/** Gradients, durations and easing curves. Every API used is in iOS 13 and macOS 10.15 (UnitCurve is iOS 17, so a curve is a small struct that makes a timingCurve Animation). */
function motionLines(plan: Plan): string[] {
  const out: string[] = [];
  if (plan.gradients.length)
    out.push(
      '',
      "/// Each gradient runs from the leading edge to the trailing edge: a DTCG gradient has stops and no angle, so the direction is this plugin's choice.",
      `public enum ${typeName(plan.prefix, 'Gradients')} {`,
      ...plan.gradients.map(
        (g) =>
          `    public static let ${g.swift} = LinearGradient(gradient: Gradient(stops: [${g.stops.map((s) => `Gradient.Stop(color: ${srgb(s.color)}, location: ${dp(s.position)})`).join(', ')}]), startPoint: .leading, endPoint: .trailing)`,
      ),
      '}',
    );
  if (plan.durations.length)
    out.push(
      '',
      '/// Durations in seconds, as the TimeInterval that `withAnimation` and `Animation` take.',
      `public enum ${typeName(plan.prefix, 'Durations')} {`,
      ...plan.durations.map((d) => `    public static let ${d.swift}: TimeInterval = ${dp(d.ms / 1000)}`),
      '}',
    );
  if (plan.easings.length) {
    const easing = typeName(plan.prefix, 'Easing');
    out.push(
      '',
      '/// A cubic Bezier easing curve as its two control points. `animation(duration:)` is `Animation.timingCurve`, which iOS 13 has.',
      `public struct ${easing} {`,
      '    public let c0x: Double',
      '    public let c0y: Double',
      '    public let c1x: Double',
      '    public let c1y: Double',
      '    public func animation(duration: TimeInterval) -> Animation {',
      '        Animation.timingCurve(c0x, c0y, c1x, c1y, duration: duration)',
      '    }',
      '}',
      '',
      `public enum ${typeName(plan.prefix, 'Easings')} {`,
      ...plan.easings.map(
        (e) => `    public static let ${e.swift} = ${easing}(c0x: ${dp(e.points[0])}, c0y: ${dp(e.points[1])}, c1x: ${dp(e.points[2])}, c1y: ${dp(e.points[3])})`,
      ),
      '}',
    );
  }
  return out;
}

const hasTypography = (plan: Plan): boolean => plan.families.length + plan.weights.length + plan.types.length > 0;

const WEIGHT: Record<number, string> = { 100: 'ultraLight', 200: 'thin', 300: 'light', 400: 'regular', 500: 'medium', 600: 'semibold', 700: 'bold', 800: 'heavy', 900: 'black' };
const DESIGN: Record<string, string> = { serif: 'serif', 'ui-serif': 'serif', monospace: 'monospaced', 'ui-monospace': 'monospaced', 'ui-rounded': 'rounded' };

const style = (plan: Plan, t: PlannedType): string => {
  const weight = t.weight === undefined ? undefined : WEIGHT[t.weight];
  // A family with a name is a font the app bundles; one that is only a generic name is the system font in that design
  const font =
    t.family && t.family.name !== t.family.generic
      ? `Font.custom(${typeName(plan.prefix, 'FontNames')}.${t.family.swift}, size: ${dp(t.size)})${weight ? `.weight(.${weight})` : ''}`
      : `Font.system(size: ${dp(t.size)}, weight: .${weight ?? 'regular'}, design: .${DESIGN[t.family?.generic ?? ''] ?? 'default'})`;
  // SwiftUI's kerning is in points: an em is the size
  const kerning = t.spacing ? ('em' in t.spacing ? t.spacing.em * t.size : t.spacing.px) : 0;
  return `    public static let ${t.swift} = ${typeName(plan.prefix, 'TextStyle')}(font: ${font}, size: ${dp(t.size)}, kerning: ${dp(kerning)}, lineHeight: ${t.lineHeight === undefined ? 'nil' : dp(t.lineHeight)})`;
};

/** Font names, weights and text styles. A SwiftUI Font holds no line height or letter spacing, so a style is a struct that carries them next to the font. */
function typographyLines(plan: Plan): string[] {
  const out: string[] = [];
  const textStyle = typeName(plan.prefix, 'TextStyle');
  if (plan.families.length)
    out.push(
      '',
      '/// The font family names in the brand. The brand names a font and ships no file: bundle the font files in your app and register them.',
      `public enum ${typeName(plan.prefix, 'FontNames')} {`,
      ...plan.families.map((f) => `    public static let ${f.swift} = ${JSON.stringify(f.name)}`),
      '}',
    );
  if (plan.weights.length)
    out.push('', `public enum ${typeName(plan.prefix, 'FontWeights')} {`, ...plan.weights.map((w) => `    public static let ${w.swift}: Font.Weight = .${WEIGHT[w.weight]}`), '}');
  if (plan.types.length) {
    const method = `${textStyle.charAt(0).toLowerCase()}${textStyle.slice(1)}`;
    out.push(
      '',
      '/// A text style. `size` and `lineHeight` are points, and `kerning` is points too (an em of letter spacing times the size). SwiftUI has no exact',
      '/// line height: set `.lineSpacing(style.lineHeight - the font line height)` yourself. The sizes are fixed; Dynamic Type is not set up here.',
      `public struct ${textStyle} {`,
      '    public let font: Font',
      '    public let size: CGFloat',
      '    public let kerning: CGFloat',
      '    public let lineHeight: CGFloat?',
      '}',
      '',
      'extension Text {',
      "    /// Applies the style's font and letter spacing.",
      `    public func ${method}(_ style: ${textStyle}) -> Text {`,
      '        self.font(style.font).kerning(style.kerning)',
      '    }',
      '}',
      '',
      `public enum ${typeName(plan.prefix, 'Typography')} {`,
      ...plan.types.map((t) => style(plan, t)),
      '}',
    );
  }
  return out;
}
