# Styles and design system

SCSS conventions for a two-layer design system: a shared **design-system
package** (colors, typography, spacing, breakpoints, layout — imported here as
`<design-system>/styles/...`; substitute the project's actual package) plus
**app-specific globals** (`src/assets/styles/`). Concrete token values (brand
colors, exact scales) live in the project's design system —
`inspire_kb/01_spec/_design-system/design-system.md` is the source of truth; the values shown here
are the token *roles* and naming conventions. Examples use the `app-` BEM
class prefix — the project declares its own.

The sections between `base:start` and `base:end` markers are the development team's
Angular rules, imported by `plugin/scripts/import-base.sh` and never edited by hand. Text
outside the markers is INSPIRE's own, and so is [`SKILL.md`](../SKILL.md): where either
differs from an imported section, INSPIRE's text wins.

<!-- base:start angular/angular-styles/SKILL.md#Imports sha256:4dc40e246ee6b2419b24a76e18207eaeb21aff6392296238c689db6d33ea542f -->
## Imports

Always import design tokens via namespaced `@use`:

```scss
// Design system tokens (from <design-system>)
@use '<design-system>/styles/colors';
@use '<design-system>/styles/typography';
@use '<design-system>/styles/spacing';

// App-specific variables and mixins
@use 'src/assets/styles/globals';
@use 'src/assets/styles/mixins';
```

**Import only what you use.** If you only need spacing, don't import colors or typography.
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Color System sha256:d3b7c13fddb0c0f94248d33d3174e177ca61ffd29859fc6bfea02ee70f83c899 -->
## Color System
<!-- base:end -->

### Primary and semantic colors (from globals)

Token roles — the project's design system supplies the values:

```scss
// Brand
globals.$color-primary            // Primary brand color
globals.$color-primary-variant    // Muted primary
globals.$color-secondary          // Secondary brand color
globals.$color-secondary-variant  // Darker secondary

// Surfaces
globals.$color-background         // Page background
globals.$color-surface            // Card/panel background

// Text
globals.$color-text               // Default text
globals.$color-text-disabled      // Disabled text

// Semantic
globals.$color-success
globals.$color-error

// Inputs
globals.$color-input-bg           // Input background
globals.$color-input-disabled

// Borders
globals.$color-border
globals.$color-divider
```

### Palette colors (from the design-system package)

```scss
// Grey scale
colors.$paletteGrey95             // Hover backgrounds
colors.$color_mediumGrey
colors.$color_darkGrey
colors.$color_lightGrey

// Alert/status colors
colors.$color_ok
colors.$color_error
colors.$color_warning
colors.$color_info

// Light variants (for badge/alert backgrounds)
colors.$color_lightOk
colors.$color_lightError
colors.$color_lightWarning
colors.$color_lightInfo

// Temperature gradient (data visualization, best → worst)
colors.$color_veryGood
colors.$color_good
colors.$color_regular
colors.$color_bad
colors.$color_veryBad

// Shadow
colors.$shadow
```

### Data visualization colors (from globals)

```scss
globals.$color-red
globals.$color-orange
globals.$color-yellow
globals.$color-green
globals.$color-blue
globals.$color-purple
globals.$color-green-dark
```

<!-- base:start angular/angular-styles/SKILL.md#Typography sha256:bff2f4c57c3df72f77036cd0c15533ec356016a5e2ed40ca6169a68631e5f24a -->
## Typography
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Typography/Font Sizes sha256:2b25c9f37e823ccebce512ae687868e35139253d422f95da0327d15e1b594c5a -->
### Font Sizes

```scss
typography.$font-size-2xl       // 32px - Page titles
typography.$font-size-xl        // 24px - Section headers
typography.$font-size-l         // 20px - Subsection headers
typography.$font-size-m         // 16px - Body text (default)
typography.$font-size-s         // 14px - Subtitles, secondary text
typography.$font-size-xs        // 12px - Detail, fine print
typography.$font-size-2xs       // 10px - Notifications
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Typography/Typography Mixins sha256:589dd51cdc1dbc37cfd652940394edf09b3515960b69dd711d6bd2ca94c2a995 -->
### Typography Mixins

```scss
@include typography.h1-text();              // Bold 32px
@include typography.h2-text();              // Bold 24px
@include typography.h3-text();              // Bold 20px
@include typography.h4-text();              // Bold 16px
@include typography.button-text();          // Bold 16px
@include typography.body-text-bold();       // Bold 16px
@include typography.body-text-regular();    // Normal 16px
@include typography.subtitle-text-bold();   // Bold 14px
@include typography.subtitle-text-regular(); // Normal 14px
@include typography.detail-text();          // Normal 12px
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Typography/Font Weights (from globals) sha256:a1a1bd8378036c2b45ab2cfbbce5946fe4e057016d004921c92a1037c54fda92 -->
### Font Weights (from globals)

```scss
globals.$font-weight-medium     // 300
globals.$font-width             // 500 - Normal
globals.$font-bold              // 600 - Bold
globals.$font-weight-large      // 700 - Extra bold
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Typography/Line Heights sha256:03a1157311b3309e3db2afb43e26b4c5e8b19996412d66dd81b2f3ca565565bc -->
### Line Heights

```scss
globals.$line-height-small      // 16px
globals.$line-height            // 20px
globals.$line-height-large      // 30px
globals.$line-height-xlarge     // 40px
globals.$line-height-big        // 48px
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Spacing sha256:99cb31d4fd6d2637830f027acc765f0f62698aba7a25d99349c83c7ae0452011 -->
## Spacing
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Spacing/Design System Scale (from web-ui-base) sha256:f44f3d2ea7b4c7e0b3740e6f5e459d4cb2102ef45825fb985c74917c71a364fc -->
### Design System Scale (from the design-system package)

```scss
spacing.$space_2xs              // 4px
spacing.$space_xs               // 8px
spacing.$space_s                // 12px
spacing.$space_m                // 16px
spacing.$space_l                // 24px
spacing.$space_xl               // 32px
spacing.$space_2xl              // 48px
spacing.$space_3xl              // 72px
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Spacing/App-Specific Margins (from globals) sha256:dcd4a04328bea07d1d1175518970d998001945da9fb330c232cb9de5a3cec011 -->
### App-Specific Margins (from globals)

```scss
globals.$margin-xs              // 4px
globals.$margin                 // 8px
globals.$margin-intermedium     // 12px
globals.$margin-medium          // 16px
globals.$margin-large           // 24px
globals.$margin-mlarge          // 28px
globals.$margin-xlarge          // 32px
globals.$margin-big             // 40px
globals.$margin-xbig            // 48px
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Spacing/App-Specific Padding (from globals) sha256:e6febb655f264397033d55f2047eb2987affabc5018214927be35ac480f52057 -->
### App-Specific Padding (from globals)

```scss
globals.$padding-xs             // 6px
globals.$padding                // 8px
globals.$padding-medium         // 14px
globals.$padding-big            // 16px
globals.$padding-xbig           // 24px
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Border & Border Radius sha256:0f0342909323c18e352e4f05360ad0ea41321928523aa6cbf21d4a2fd0c3f203 -->
## Border & Border Radius

```scss
globals.$border-radius-xs       // 4px - Buttons, small elements
globals.$border-radius-s        // 3px - Compact radius
globals.$border-radius          // 6px - Standard (most common)
globals.$border-radius-m        // 8px - Medium
globals.$border-radius-big      // 16px - Cards, large containers

globals.$border-thickness       // 1.5px
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Component SCSS Structure sha256:2114ad5bd3716fe5142b9fc84b3aa6eae637b66dcf26b30dfedc1e4283f63cd3 -->
## Component SCSS Structure
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Component SCSS Structure/Standard Pattern sha256:dd744dd187268ca7833e9153ea9a2d563be45347f27ed0b1e3a74722a15d25fa -->
### Standard Pattern

```scss
@use '<design-system>/styles/colors';
@use '<design-system>/styles/typography';
@use '<design-system>/styles/spacing';
@use 'src/assets/styles/globals';

:host {
  display: block;

  .app-feature-name {
    display: flex;
    flex-direction: column;
    gap: spacing.$space_l;

    &__header {
      display: flex;
      align-items: center;
      gap: spacing.$space_m;
      padding: globals.$padding-xbig;
      min-height: globals.$height-card-header;

      &__title {
        font-size: typography.$font-size-xl;
        font-weight: globals.$font-bold;
        line-height: globals.$line-height-large;
        color: globals.$color-text;
      }

      &__subtitle {
        @include typography.subtitle-text-regular();
        color: globals.$color-text-disabled;
      }
    }

    &__body {
      padding: globals.$padding-xbig;
    }

    &__footer {
      display: flex;
      justify-content: flex-end;
      gap: spacing.$space_xs;
      padding: globals.$padding-big;
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Component SCSS Structure/Card Pattern sha256:95cd290983d3d45973882a719ece4bee31628b21cf6dbf137f0e70f83b58a660 -->
### Card Pattern

```scss
.app-card {
  display: flex;
  flex-direction: column;
  padding: globals.$padding-big;
  gap: globals.$padding-xs;
  background: globals.$color-surface;
  box-shadow: colors.$shadow;
  border-radius: globals.$border-radius;
  margin-bottom: globals.$margin-medium;

  &--clickable {
    cursor: pointer;

    &:hover {
      background-color: colors.$paletteGrey95;
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Component SCSS Structure/Table Pattern sha256:b7fa341e3029f53af75dc78f247668132604a3041b2498dd96228c6f8553efe1 -->
### Table Pattern

```scss
.app-table-container {
  width: 100%;

  table {
    width: 100%;
    border-collapse: collapse;
    border-radius: globals.$border-radius;
    overflow: hidden;
    box-shadow: colors.$shadow;
  }

  .clickable-row {
    cursor: pointer;

    &:hover {
      background-color: colors.$paletteGrey95;
    }
  }

  // Column widths
  .mat-column-name { width: globals.$flex-size-30; }
  .mat-column-status { width: globals.$flex-size-10; text-align: center; }
  .mat-column-actions { width: globals.$flex-size-5; }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Component SCSS Structure/Status Badge Pattern sha256:966da75d022ee06b58c0522ee3c8337670f5d328ac6b83f42b6a6e290f98bf08 -->
### Status Badge Pattern

```scss
.app-badge {
  display: inline-flex;
  align-items: center;
  padding: spacing.$space_2xs spacing.$space_xs;
  border-radius: 12px;
  @include typography.detail-text();

  &--success {
    color: globals.$color-success;
    background-color: colors.$color_lightOk;
  }

  &--error {
    color: globals.$color-error;
    background-color: colors.$color_lightError;
  }

  &--warning {
    color: colors.$color_warning;
    background-color: colors.$color_lightWarning;
  }

  &--info {
    color: colors.$color_info;
    background-color: colors.$color_lightInfo;
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Material Design Overrides sha256:307a29c44f7e0478b2f595f72a6c8bb0ea8575f7aa91ac36052871e5c6e5f567 -->
## Material Design Overrides

Use `::ng-deep` sparingly and scoped to `:host`:

```scss
// Scoped Material override
:host ::ng-deep {
  .mat-mdc-form-field-subscript-wrapper {
    display: none;
  }

  .mat-mdc-tab-body-content {
    padding: globals.$margin-large;
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Shared Mixins sha256:c1bd146da5ee1f98ce8945078f785d55eadd9e4a5c9d90ac28ac7e3d0655369c -->
## Shared Mixins

```scss
@use 'src/assets/styles/mixins';

// Clickable row hover effect
@include mixins.clickable-row-mixin;

// Clickable hover (standalone)
@include mixins.clickable-hover-mixin;

// Stroked button (primary/secondary)
@include mixins.stroked-button;

// Button with icon
@include mixins.app-button-with-icon-start;

// Custom scrollbar
&::-webkit-scrollbar { @include mixins.scrollbar(); }
&::-webkit-scrollbar-track { @include mixins.scrollbar-track(); }
&::-webkit-scrollbar-thumb { @include mixins.scrollbar-thumb(); }
```
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Naming Conventions sha256:6b958886a5c2ccb7a3688ba02e963363ea8bc007c9127e7b7b4172789a4a6c42 -->
## Naming Conventions

- **Component root class:** `.app-feature-name` (prefix `app-`)
- **BEM blocks:** `.app-feature-name__section__element`
- **BEM modifiers:** `.app-feature-name--variant`
- **State classes:** `.is-active`, `.is-disabled`, `.is-loading`
- **SCSS variables:** `$kebab-case` (e.g., `$card-width`)
<!-- base:end -->

<!-- base:start angular/angular-styles/SKILL.md#Key Rules sha256:2b83915fe685a6f91543cf6ec2ef9cfbed7c14dd5f2e26fa95228717b9c2cacf -->
## Key Rules

1. Always use `:host` as the root scope
2. Prefer design tokens over hardcoded values
3. Use `globals.$` for app-specific values, `spacing.$`/`typography.$`/`colors.$` for design system tokens
4. Use BEM naming with `app-` prefix
5. Avoid `!important` except in global utility classes
6. Use `::ng-deep` only when necessary, always scoped with `:host`
7. Define component-local variables at the top of the file

For responsive design, Material overrides, and advanced patterns, see the patterns further down this file.
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Table of Contents sha256:a39718c7eb366c90319d5af2e69664cc501f1e6f133d29d090a7409146f2273b -->
## Table of Contents
- [Responsive Design](#responsive-design)
- [Layout Patterns](#layout-patterns)
- [Material Component Overrides](#material-component-overrides)
- [ag-Grid Theming](#ag-grid-theming)
- [Data Visualization Colors](#data-visualization-colors)
- [Animation Patterns](#animation-patterns)
- [Dark Mode Support](#dark-mode-support)
- [Utility Classes](#utility-classes)
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Responsive Design sha256:841e0633eac0c27ca1e23cf8e0c22187eea9e632ec06329cf93ad5222785df64 -->
## Responsive Design
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Responsive Design/Breakpoints sha256:c083e3686f2e53f544ae40c68b376d62725ca5399d128b66961a98a446baab68 -->
### Breakpoints

```scss
@use '<design-system>/styles/global' as breakpoints;

// Mobile:           360px - 719px
// Tablet:           720px - 1023px
// Tablet Landscape: 1024px - 1279px
// Desktop:          1280px+
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Responsive Design/Media Query Mixins sha256:338354a5f3d569a1071fb60a4b42ca4f4b8736d2d9cef388e2b9eb8fcb51124d -->
### Media Query Mixins

```scss
@use '<design-system>/styles/global' as breakpoints;

:host {
  .app-dashboard {
    display: grid;
    gap: spacing.$space_l;

    // Desktop: 3 columns
    @include breakpoints.for-desktop() {
      grid-template-columns: repeat(3, 1fr);
    }

    // Tablet landscape: 2 columns
    @include breakpoints.for-tablet-landscape() {
      grid-template-columns: repeat(2, 1fr);
    }

    // Tablet: 2 columns, tighter gap
    @include breakpoints.for-tablet() {
      grid-template-columns: repeat(2, 1fr);
      gap: spacing.$space_m;
    }

    // Mobile: single column
    @include breakpoints.for-mobile() {
      grid-template-columns: 1fr;
      gap: spacing.$space_s;
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Responsive Design/Responsive Container Pattern sha256:82b81338ef7f77957c83cf7d73fc34f33003cf505764ad9b36ba158c8df360fc -->
### Responsive Container Pattern

```scss
:host {
  .app-container {
    width: 100%;
    max-width: globals.$width-default-view; // 1200px
    margin-left: auto;
    margin-right: auto;
    padding: 0 globals.$padding-xbig;

    &--wide {
      max-width: globals.$width-max-view; // 1280px
    }

    &--narrow {
      max-width: globals.$width-content; // 960px
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Responsive Design/Grid Layout System sha256:ec8efbdd02d571ca24dcb706cd9a3337abaf06efb196c4767c0b334a132e0901 -->
### Grid Layout System

```scss
@use '<design-system>/styles/layout';

// 12-column responsive grid
:host {
  @include layout.container-grid(12, 58px, 24px); // Desktop
}

// Or manual grid
.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: spacing.$space_l;
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Layout Patterns sha256:27e6af95088fdf17ed42f1204302e5c630dcd34726e51888d835864aee5ee966 -->
## Layout Patterns
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Layout Patterns/Page Layout sha256:66f3a489b2b3147894d0343a9d1f805e55c98b4c1f3c3b1410033746a3e3a962 -->
### Page Layout

```scss
:host {
  .app-page {
    display: flex;
    flex-direction: column;
    height: 100%;

    &__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: globals.$padding-xbig;
      min-height: globals.$height-card-header;
      border-bottom: globals.$border-thickness solid globals.$color-divider;
    }

    &__content {
      flex: 1;
      overflow-y: auto;
      padding: globals.$padding-xbig;

      // Custom scrollbar
      &::-webkit-scrollbar { @include mixins.scrollbar(); }
      &::-webkit-scrollbar-track { @include mixins.scrollbar-track(); }
      &::-webkit-scrollbar-thumb { @include mixins.scrollbar-thumb(); }
    }

    &__footer {
      display: flex;
      justify-content: flex-end;
      gap: spacing.$space_xs;
      padding: globals.$padding-big;
      border-top: globals.$border-thickness solid globals.$color-divider;
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Layout Patterns/Sidebar Layout sha256:4cf2cc95f76ef733ed2378d07de43fa9b475522a387d731cc577d51f13d8a54e -->
### Sidebar Layout

```scss
:host {
  .app-sidebar-layout {
    display: flex;
    height: 100%;

    &__sidebar {
      width: 280px;
      min-width: 280px;
      padding: globals.$padding-left-sidebar;
      border-right: globals.$border-thickness solid globals.$color-divider;
      overflow-y: auto;
    }

    &__main {
      flex: 1;
      padding: globals.$padding-right-sidebar;
      overflow-y: auto;
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Layout Patterns/Flex Row with Alignment sha256:04f1826130c4a43e8a0a39ffc6d6c9156c8b3cef63c2581ad4bbc85abe5a0bc5 -->
### Flex Row with Alignment

```scss
.app-row {
  display: flex;
  align-items: center;
  gap: spacing.$space_xs;

  &--between {
    justify-content: space-between;
  }

  &--end {
    justify-content: flex-end;
  }

  &--wrap {
    flex-wrap: wrap;
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Layout Patterns/Center Content (No Data / Empty State) sha256:b7c201fc9b6ccc6c91c2e9d0d47beab83d944513cea42fae4495226acbe806d8 -->
### Center Content (No Data / Empty State)

```scss
.app-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: globals.$margin-xbig;
  margin-top: globals.$margin-top-no-data; // 6rem
  color: globals.$color-text-disabled;

  mat-icon {
    font-size: 48px;
    width: 48px;
    height: 48px;
    margin-bottom: spacing.$space_m;
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Material Component Overrides sha256:a228e7ccd909f6b747334eee53fab1f0bfeeced16e83538282260cafcb752611 -->
## Material Component Overrides
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Material Component Overrides/Form Field sha256:5cd8afba2a6dbc65c54bcc9be176e751e0daf2cf57173a85be889b09f04e14f0 -->
### Form Field

```scss
:host ::ng-deep {
  // Remove subscript wrapper (hint/error space)
  .mat-mdc-form-field-subscript-wrapper {
    display: none;
  }

  // Compact form field
  .mat-mdc-form-field {
    .mat-mdc-text-field-wrapper {
      height: 40px;
      background-color: globals.$color-input-bg;
      border-radius: globals.$border-radius-xs;
    }
  }

  // Disabled state
  .mat-mdc-form-field.mat-form-field-disabled {
    .mat-mdc-text-field-wrapper {
      background-color: globals.$color-input-disabled;
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Material Component Overrides/Select with appSelectStyle sha256:7b63cc4c83faa5ed911c99e4f1717db681122bebe2f87f9fb52fa4aaa05e178c -->
### Select with appSelectStyle

```scss
:host ::ng-deep {
  // Select panel
  .app-select-panel {
    .mat-mdc-option.mdc-list-item--selected {
      background-color: colors.$color_lightVeryGood;
    }
  }

  // Custom arrow icon
  .mat-mdc-select-arrow-wrapper {
    .mat-mdc-select-arrow {
      width: 8px;
      height: 8px;
      border-left: 2px solid globals.$color-primary;
      border-bottom: 2px solid globals.$color-primary;
      border-right: none;
      border-top: none;
      transform: rotate(-45deg);
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Material Component Overrides/Dialog sha256:10214279192846abb025ec7df8206349042af282dd22e695190a357795ea4b19 -->
### Dialog

```scss
:host ::ng-deep {
  .mat-mdc-dialog-container {
    border-radius: globals.$border-radius-m;

    .mat-mdc-dialog-title {
      @include typography.h3-text();
      padding: globals.$padding-xbig;
    }

    .mat-mdc-dialog-content {
      padding: 0 globals.$padding-xbig;
      max-height: 80vh;
    }

    .mat-mdc-dialog-actions {
      padding: globals.$padding-big globals.$padding-xbig;
      gap: spacing.$space_xs;
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Material Component Overrides/Tabs sha256:ee44043e9178b46d25736e65da22d343934d1c07baa3b2e94cf4a913e6c90b9b -->
### Tabs

```scss
:host ::ng-deep {
  .mat-mdc-tab-group {
    .mat-mdc-tab-header {
      border-bottom: globals.$border-thickness solid globals.$color-divider;
    }

    .mat-mdc-tab-body-content {
      padding: globals.$margin-large;
    }

    // Active tab indicator color
    .mdc-tab-indicator__content--underline {
      border-color: globals.$color-primary;
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Material Component Overrides/Tooltip sha256:131b4f4756f8f7bc90e824a1615967c83fbf01498c38b2ee466f58c40b95dd24 -->
### Tooltip

```scss
// Global tooltip styling (in styles.scss or override file)
.mat-mdc-tooltip .mdc-tooltip__surface {
  background-color: globals.$color-secondary;
  @include typography.detail-text();
  border-radius: globals.$border-radius-xs;
  max-width: 300px;
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#ag-Grid Theming sha256:a096f6f958b73e5ef80bc5aea37c965ff4ea53fc8102c3ccd2943628d9ccdcd3 -->
## ag-Grid Theming
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#ag-Grid Theming/Custom Theme sha256:c95382139d4a0021c9e222995257d9f384566c051a3db537eac5728c3cae60ec -->
### Custom Theme

```scss
@use 'src/assets/styles/globals';

// Theme parameters
$app-grid-params: (
  background-color: globals.$color-row,
  odd-row-background-color: globals.$color-row-odd,
  header-background-color: globals.$color-background,
  font-family: Roboto,
  font-size: globals.$font-size,
  border-radius: globals.$border-radius,
  row-height: 50px,
  header-height: 50px,
  header-foreground-color: globals.$color-text,
  foreground-color: globals.$color-text,
  selected-row-background-color: colors.$color_lightInfo,
  range-selection-border-color: globals.$color-primary,
);
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#ag-Grid Theming/Cell Styling sha256:24ddf34443bf957c7cfa9c7e1ee555d1b9f75c4d4c6973a90d7e2195a9148e35 -->
### Cell Styling

```scss
:host ::ng-deep {
  .ag-theme-app {
    // Row hover
    .ag-row:hover {
      background-color: globals.$color-hover-background;
    }

    // Cell padding
    .ag-cell {
      padding: 0 spacing.$space_xs;
      display: flex;
      align-items: center;
    }

    // Header styling
    .ag-header-cell {
      font-weight: globals.$font-bold;
      text-transform: uppercase;
      font-size: typography.$font-size-xs;
    }

    // Conflicting row highlight
    .ag-row.row-conflicting {
      background-color: globals.$color-row-conflicting;
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Data Visualization Colors sha256:4bae4342cea3e69846eb4845ed366e9d21d55d35453db640d507ebb8f2efe54d -->
## Data Visualization Colors
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Data Visualization Colors/Chart Color Palette sha256:d41aa4701ff6f8f1779a0fad8d2d6f78681a9eed17e9cebeb87803e357cfc9ff -->
### Chart Color Palette

```scss
// Sequential palette for charts
$chart-colors: (
  globals.$color-blue,
  globals.$color-green,
  globals.$color-orange,
  globals.$color-red,
  globals.$color-purple,
  globals.$color-yellow,
  globals.$color-green-dark,
);

// Temperature scale (quantitative)
$temperature-scale: (
  good: colors.$color_veryGood,
  moderate: colors.$color_good,
  neutral: colors.$color_regular,
  poor: colors.$color_bad,
  critical: colors.$color_veryBad,
);
```
<!-- base:end -->

### Severity badge colors

```scss
.app-severity {
  display: inline-flex;
  align-items: center;
  padding: spacing.$space_2xs spacing.$space_xs;
  border-radius: globals.$border-radius-xs;
  @include typography.detail-text();
  font-weight: globals.$font-bold;

  &--critical {
    color: colors.$color_veryBad;
    background-color: colors.$color_lightError;
  }

  &--high {
    color: colors.$color_bad;
    background-color: rgba(colors.$color_bad, 0.1);
  }

  &--medium {
    color: colors.$color_regular;
    background-color: colors.$color_lightInfo;
  }

  &--low {
    color: colors.$color_good;
    background-color: colors.$color_lightOk;
  }

  &--ok {
    color: colors.$color_veryGood;
    background-color: colors.$color_lightOk;
  }
}
```

<!-- base:start angular/angular-styles/references/style-patterns.md#Animation Patterns sha256:2460d16e080c93bbd064248c32019e0ae5dd5f3e2fc3d27fa6615e2b845ca275 -->
## Animation Patterns
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Animation Patterns/Transition Utilities sha256:8d0e862157cde901419d576db29a4bb7c5664c075c8f9bb6fc3266d027c71fd7 -->
### Transition Utilities

```scss
// Standard transition
$transition-fast: 150ms ease-in-out;
$transition-default: 200ms ease-in-out;
$transition-slow: 300ms ease-in-out;

// Hover transitions
.app-card--clickable {
  transition: background-color $transition-fast,
              box-shadow $transition-default;

  &:hover {
    background-color: colors.$paletteGrey95;
    box-shadow: 0px 2px 16px rgba(0, 0, 0, 0.16);
  }
}

// Expand/collapse
.app-collapsible {
  overflow: hidden;
  transition: max-height $transition-slow;

  &--collapsed {
    max-height: 0;
  }

  &--expanded {
    max-height: 1000px;
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Animation Patterns/Loading Skeleton sha256:4bd7dd19a0e6065b9d8275ce0b4907528774600d059796c365f4460b344f9054 -->
### Loading Skeleton

```scss
.app-skeleton {
  background: linear-gradient(
    90deg,
    globals.$color-input-bg 25%,
    colors.$color_lightGrey 50%,
    globals.$color-input-bg 75%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: globals.$border-radius-xs;

  &--text {
    height: 14px;
    width: 60%;
    margin-bottom: spacing.$space_xs;
  }

  &--title {
    height: 24px;
    width: 40%;
    margin-bottom: spacing.$space_m;
  }

  &--avatar {
    height: 40px;
    width: 40px;
    border-radius: 50%;
  }
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Dark Mode Support sha256:6440e0c27ec7eac6060bdeb5365784b0aab36d80cc763b3ff1edef0b8e5d668e -->
## Dark Mode Support

The design system uses `light-dark()` CSS function for automatic dark mode:

```scss
// CSS variables with light/dark support
:root {
  --color_shadow: 0px 0px 12px 0px light-dark(
    rgba(0, 0, 0, 0.12),
    rgba(69, 69, 69, 1)
  );
}

// Dynamic palette colors (auto-switch)
colors.$lightDarkPrimary0    // through $lightDarkPrimary100
colors.$lightDarkGrey0       // through $lightDarkGrey100
colors.$lightDarkError0      // through $lightDarkError100
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Utility Classes sha256:62485fd078c2d49203eab22240911618c53f5b95af77627fbabd22742cc84fca -->
## Utility Classes
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Utility Classes/Available Global Utilities (from styles.scss) sha256:f4a319f757ea05b039694faab5bc7eb517cf2efdcb3d192f5fab8c928b8e2a68 -->
### Available Global Utilities (from styles.scss)

```scss
// Margins
.margin              // 5px all
.margin-left         // 5px left
.margin-right        // 5px right
.margin-top          // 5px top
.margin-bottom       // 5px bottom

// Padding
.padding             // 5px all
.padding-left        // 5px left
.padding-right       // 5px right
.padding-top         // 5px top
.padding-bottom      // 5px bottom

// Text alignment
.align-right
.align-left

// Font styles
.font-italic
.font-error          // Error color + bold

// Layout
.width-all           // width: 100%
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Utility Classes/Input Row Pattern (Label + Value) sha256:e5f402550269bf709b70349a510d1cf593e69eb0f8a41c63cd42e150c86ea82c -->
### Input Row Pattern (Label + Value)

```scss
// Used for form-like read-only displays
.input-row {
  color: globals.$color-text;

  label {
    font-weight: globals.$font-width;

    &:after {
      content: ':';
    }
  }
}
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Z-Index Scale sha256:9cf9796b0b4cacd5cea81e6babf4e17b4c14bef510ec6cb63396c531167ede12 -->
## Z-Index Scale

```scss
$z-index-options: 10;      // Dropdowns, tooltips
$z-index-login: 15;        // Login overlay
// Material dialog: 1000 (framework default)
// Material snackbar: 1001
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#File Organization sha256:24b69d6ef9d33c9eddc5e37eb14a8773d28074557d7f3deeade3ddcfd54cf83a -->
## File Organization

```
src/
├── styles.scss                           # Root: global styles & utilities
└── assets/styles/
    ├── _globals.scss                     # App variables, colors, spacing
    ├── _palette.scss                     # Material color palette
    ├── styles.scss                       # Aggregator (imports all)
    ├── mixins.scss                       # Shared mixins
    └── overrides/
        ├── ag-grid.override.scss         # ag-Grid theme
        ├── mat-table.override.scss       # Material Table
        ├── app-select-style.override.scss # Material Select
        └── ...                           # Other library overrides

node_modules/<design-system>/styles/
├── _colors.scss                          # Color palettes & CSS vars
├── _typography.scss                      # Font sizes & mixins
├── _spacing.scss                         # Spacing scale
├── _global.scss                          # Breakpoints & media queries
├── _layout.scss                          # Grid system
└── overrides/                            # 18+ Material overrides
```
<!-- base:end -->

<!-- base:start angular/angular-styles/references/style-patterns.md#Quick Reference sha256:5afd90da3b933ebedf9a45aa9e544d81c02a70e0faccba17059b55e1924584f5 -->
## Quick Reference

| Need | Use |
|------|-----|
| Primary color | `globals.$color-primary` |
| Text color | `globals.$color-text` |
| Background | `globals.$color-background` |
| Card bg | `globals.$color-surface` |
| Shadow | `colors.$shadow` |
| Border radius | `globals.$border-radius` (6px) |
| Standard gap | `spacing.$space_l` (24px) |
| Body padding | `globals.$padding-xbig` (24px) |
| Small gap | `spacing.$space_xs` (8px) |
| Font size body | `typography.$font-size-m` (16px) |
| Font size small | `typography.$font-size-s` (14px) |
| Font bold | `globals.$font-bold` (600) |
| Hover bg | `colors.$paletteGrey95` |
| Divider | `globals.$color-divider` |
<!-- base:end -->

**In INSPIRE:** the Material override sections apply only when the project uses Angular
Material, and the ag-Grid theming sections only when it uses ag-Grid.
