# win95 - [REDACTED] Retro 95 Theme for VS Code

**win95** is a free, oldschool light color theme for Visual Studio Code, Cursor and VSCodium that recreates the look of a certain 1995 operating system: a silver-gray `#C0C0C0` editor and window, a navy `#00007F` activity bar and a teal `#018283` status bar, with dark syntax colors that all meet the 4.5:1 WCAG contrast minimum. Extension ID: `asilva.win95`.

![win95 VS Code theme showing Go code and a terminal in dark, readable colors on an all-gray window, with a navy activity bar and teal status bar](example-v5.png)

## Quick facts

| | |
|---|---|
| Extension ID | `asilva.win95` |
| Theme type | Light |
| Works in | VS Code, Cursor, VSCodium, Windsurf and other VS Code-based editors |
| Price | Free |
| License | [MIT](LICENSE) |
| Get it from | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=asilva.win95) · [Open VSX](https://open-vsx.org/extension/asilva/win95) |

## Compatibility

| System | Compatible? |
|---|---|
| Windows 11 | ✅ |
| Windows 10 | ✅ |
| macOS | ✅ |
| Linux | ✅ |
| Windows 95 | ❌ Sorry |

## Install

- **Extensions view:** press `Ctrl+Shift+X` (`Cmd+Shift+X` on macOS), search for `win95` and click **Install**.
- **Quick Open:** press `Ctrl+P` (`Cmd+P` on macOS) and run `ext install asilva.win95`.
- **Command line:** `code --install-extension asilva.win95`
- **Cursor, VSCodium, Windsurf:** search for `win95` in the Extensions view. These editors install from [Open VSX](https://open-vsx.org/extension/asilva/win95).

## Activate the theme

1. Press `Ctrl+K Ctrl+T` (`Cmd+K Cmd+T` on macOS), or run **Preferences: Color Theme** from the Command Palette.
2. Select **win95**.

Or set it in `settings.json`:

```json
"workbench.colorTheme": "win95"
```

## Color palette

### Interface

| Element | Color |
|---|---|
| Editor background | `#C0C0C0` silver gray |
| Editor text | `#000000` black |
| Activity bar | `#00007F` navy |
| Status bar | `#018283` teal |
| Sidebar | `#C0C0C0` silver gray |
| Tab bar | `#C0C0C0` silver gray |
| Inactive tabs | `#B0B0B0` |
| Selected items | `#000080` navy, `#FFFFFF` text |
| Input fields | `#D4D4D4`, `#606060` border |
| Selection | `#ADD8E6` light blue |
| Current line | `#CCCCCC` |
| Line numbers | `#484848` |
| Errors / warnings / info | `#A00000` / `#7A4200` / `#000080` |

### Syntax

| Token | Color |
|---|---|
| Comments | `#002808` dark green, italic |
| Keywords | `#0030C2` blue |
| Strings | `#883000` brown |
| Numbers and constants (`true`, `nil`) | `#6E0078` purple |
| Function names | `#000000` black, bold |
| Types and classes | `#005058` teal |
| Operators | `#000000` black |
| Punctuation | `#303030` dark gray |

## Features

- **Old-school mid-90s interface colors:** silver-gray editor, sidebar, tabs, menus, panels and buttons, with a navy activity bar, a teal status bar and navy selected items.
- **Matching terminal:** all 16 terminal colors are readable on silver gray.
- **Readable syntax highlighting:** every syntax color has at least 4.5:1 contrast on the gray editor, and on its selection, search and diff highlights.
- **Color-blind friendly:** the main syntax colors stay distinct in simulations of red, green and blue color blindness.
- **Classic light-blue selection** and a light current-line highlight.
- **Color-coded diagnostics:** dark red errors, brown warnings and navy info messages.
- **Works with any language** that VS Code highlights, including Go, TypeScript, JavaScript, Python, Rust, HTML, CSS, JSON and Markdown.

## FAQ

### Is win95 free?

Yes. win95 is free and open source under the MIT License.

### Does win95 work in Cursor, VSCodium or Windsurf?

Yes. The theme is published to the VS Code Marketplace and to Open VSX, so it installs in VS Code and in editors based on it, such as Cursor, VSCodium and Windsurf.

### Is there a dark version of win95?

No. win95 is a light theme only, like the 1995 original.

### How do I change a single color?

Override it for this theme only in `settings.json`:

```json
"workbench.colorCustomizations": {
  "[win95]": {
    "editor.background": "#BFBFBF"
  }
},
"editor.tokenColorCustomizations": {
  "[win95]": {
    "comments": "#005000"
  }
}
```

### How do I switch back to my previous theme?

Press `Ctrl+K Ctrl+T` (`Cmd+K Cmd+T` on macOS) and pick another theme. To remove win95 completely, uninstall it from the Extensions view.

### What does [REDACTED] stand for?

A word we were asked to remove from the title.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## Feedback and Contributions

If you encounter any issues or have suggestions for improvement, please [submit an issue](https://github.com/arxdsilva/win95/issues) or [create a pull request](https://github.com/arxdsilva/win95/pulls) on the GitHub repository.

## License

This theme is licensed under the [MIT License](LICENSE).

Windows is a trademark of the Microsoft group of companies. This project is not affiliated with or endorsed by Microsoft.
