[![npm](https://img.shields.io/npm/v/@link-assistant/claude-profiles.svg)](https://npmjs.com/@link-assistant/claude-profiles)
[![License](https://img.shields.io/badge/license-Unlicense-blue.svg)](https://github.com/link-assistant/claude-profiles/blob/main/LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/link-assistant/claude-profiles?style=social)](https://github.com/link-assistant/claude-profiles/stargazers)

[![Open in Gitpod](https://img.shields.io/badge/Gitpod-ready--to--code-f29718?logo=gitpod)](https://gitpod.io/#https://github.com/link-assistant/claude-profiles)
[![Open in GitHub Codespaces](https://img.shields.io/badge/GitHub%20Codespaces-Open-181717?logo=github)](https://github.com/codespaces/new?hide_repo_select=true&ref=main&repo=link-assistant/claude-profiles)

# Claude Profiles

A powerful CLI tool to manage multiple Claude configuration profiles using GitHub Gists as secure cloud storage. This tool enables you to store, restore, and synchronize Claude configurations across machines, supporting both macOS and Linux platforms with automatic credential format conversion.

Perfect for developers working with:
- **Cloud Development Environments**: GitPod, GitHub Codespaces, and other cloud IDEs
- **Multiple Devices**: Seamlessly sync profiles between your macOS laptop, Linux desktop, and cloud workspaces
- **Team Environments**: Share configurations across team development environments
- **Ephemeral Environments**: Quickly restore your Claude setup in temporary containers or VMs

## Features

### Core Functionality
- **Profile Management**: Store, restore, and delete multiple Claude configuration profiles
- **Cloud Storage**: Uses GitHub Gists (secret) for secure profile storage
- **Cross-Platform Support**: Works on macOS and Linux with automatic credential format conversion
- **macOS Keychain Integration**: Fully supports macOS Keychain credentials storage and retrieval
- **Watch Mode**: Automatically saves configuration changes to a profile with intelligent debouncing
- **Profile Verification**: Validates profile integrity before restoration
- **No Dependencies**: Uses dynamic module loading (use-m) - no package.json required
- **Comprehensive Logging**: Optional file logging and verbose mode for debugging

### What Gets Backed Up
- `~/.claude/` directory - **entire directory with all subdirectories and files**:
  - IDE lock files (`ide/*.lock`)
  - Plugin configurations (`plugins/`)
  - Project history and conversations (`projects/`)
  - Todo items (`todos/`)
  - Shell snapshots (`shell-snapshots/`)
  - Settings and statistics (`settings.json`, `statsig/`)
  - All other Claude-related data
- `~/.claude.json` (main configuration file)
- `~/.claude.json.backup` (configuration backup)
- macOS Keychain credentials (exported to archive as `.macos.credentials.json`)
- Linux credentials file (`~/.claude/.credentials.json`)

### Restore Behavior
**Important**: When restoring a profile:
- **Files are overwritten**: Existing files with the same name will be replaced
- **New files are added**: Files from the backup are added to existing directories
- **Existing files are preserved**: Files not in the backup remain untouched
- **Merge behavior**: The restore process merges the backup with existing content:
  - Project conversations are merged (existing conversations remain)
  - Todo items are merged (existing todos remain)
  - Settings files (`settings.json`, `config.json`) are overwritten with backup versions
  - Lock files and temporary files are overwritten

## Installation

### Prerequisites
- Node.js (v18 or higher)
- GitHub CLI (`gh`) authenticated with gist permissions
- `unzip` command (pre-installed on macOS, may need installation on Linux)

### Install via Package Manager (Recommended)

#### Using Bun (Fastest)
```bash
bun install -g @link-assistant/claude-profiles
```

#### Using npm
```bash
npm install -g @link-assistant/claude-profiles
```

After installation, the tool will be available globally as `claude-profiles`:

```bash
claude-profiles --help
```

### Install from Source

1. **Install GitHub CLI** (if not already installed):
   ```bash
   # macOS
   brew install gh

   # Ubuntu/Debian
   sudo apt install gh

   # Other Linux distributions
   # Visit: https://github.com/cli/cli#installation
   ```

2. **Authenticate with GitHub**:
   ```bash
   gh auth login -s gist
   ```
   Follow the prompts and ensure you grant the `gist` scope for creating and managing gists.

3. **Clone or download the tool**:
   ```bash
   # Option A: Clone the repository
   git clone https://github.com/link-assistant/claude-profiles.git
   cd claude-profiles
   chmod +x claude-profiles.mjs

   # Option B: Download directly
   curl -O https://raw.githubusercontent.com/link-assistant/claude-profiles/main/claude-profiles.mjs
   chmod +x claude-profiles.mjs
   ```

4. **Verify installation**:
   ```bash
   # If installed via npm
   claude-profiles --list
   
   # If using from source
   ./claude-profiles.mjs --list
   ```

## Usage

### Basic Commands

#### List All Profiles
```bash
claude-profiles --list
# or
claude-profiles -l
```

#### Store Current Configuration
```bash
claude-profiles --store work
# or
claude-profiles --save work
# or
claude-profiles -s work
```

#### Restore a Profile
```bash
claude-profiles --restore personal
# or
claude-profiles -r personal
```

#### Delete a Profile
```bash
claude-profiles --delete old-profile
# or
claude-profiles -d old-profile
```

#### Verify Profile Integrity
```bash
claude-profiles --verify work
# or
claude-profiles -v work
```

**Note**: If you're using the tool from source instead of npm, prefix commands with `./` like `./claude-profiles.mjs --list`

### Advanced Features

#### Watch Mode
Automatically saves configuration changes to a profile with a 30-second throttle:
```bash
claude-profiles --watch work

# With verbose logging
claude-profiles --watch work --verbose

# With file logging
claude-profiles --watch work --log

# With custom log file
claude-profiles --watch work --log=/path/to/log-file.txt
```

**Watch Mode Features:**
- Monitors all Claude configuration files for changes
- Debounced saves (waits 2 seconds after last change)
- Minimum 30-second interval between saves to prevent excessive updates
- On macOS, also monitors Keychain credentials changes
- Graceful shutdown with Ctrl+C

#### Verbose Mode
Enable detailed logging for troubleshooting:
```bash
claude-profiles --store work --verbose
```

#### File Logging
Save all output to a log file:
```bash
# Auto-generated filename with timestamp
claude-profiles --store work --log

# Custom log file
claude-profiles --store work --log=claude-backup.log
```

#### Skip Projects Folder
Exclude the projects folder from backups to reduce profile size:
```bash
# Store profile without projects folder
claude-profiles --store work --skip-projects

# Restore and watch without projects
claude-profiles --restore work --watch work --skip-projects

# Useful when projects folder is large
claude-profiles --watch work --skip-projects
```

**Use Cases:**
- Reduce backup size when projects folder contains large conversation histories
- Avoid hitting GitHub's 10MB gist size limit
- Focus on configuration and settings without project data

## Profile Names

Profile names must follow these rules:
- Only lowercase letters (a-z)
- Numbers (0-9)
- Hyphens (-)
- Examples: `work`, `personal`, `client-1`, `dev-2024`

## Cross-Platform Support

### macOS ↔ Linux Profile Compatibility

The tool automatically handles credential format conversion between platforms:

#### macOS → Linux
When restoring a macOS profile on Linux:
- Keychain credentials are converted to Linux format
- Credentials are saved to `~/.claude/.credentials.json`
- Both old (underscore) and new (claudeAiOauth) formats are supported

#### Linux → macOS
When restoring a Linux profile on macOS:
- Linux credentials are converted to Keychain format
- Credentials are stored in macOS Keychain
- Legacy Linux formats are automatically upgraded

### Credential Formats

The tool supports multiple credential formats:

1. **Modern Format** (with claudeAiOauth wrapper):
   ```json
   {
     "claudeAiOauth": {
       "accessToken": "...",
       "refreshToken": "...",
       "expiresAt": "...",
       "scopes": ["user:inference"],
       "subscriptionType": "max"
     }
   }
   ```

2. **Legacy Linux Format** (underscore format):
   ```json
   {
     "access_token": "...",
     "refresh_token": "...",
     "expiry_date": "...",
     "scopes": ["user:inference"],
     "subscriptionType": "max"
   }
   ```

All formats are automatically detected and converted as needed.

## Error Handling & Edge Cases

### GitHub Authentication Issues

#### Missing Gist Scope
**Problem**: Token lacks gist permissions
```
❌ Permission error creating gist
```
**Solution**:
```bash
gh auth refresh -s gist
```

#### Wrong Account
**Problem**: Gist owned by different GitHub account
```
❌ HTTP 409 - Gist cannot be updated
```
**Solution**:
```bash
# Check current account
gh auth status

# Re-login with correct account
gh auth login
```

#### Rate Limiting
**Problem**: Too many API requests
```
⚠️ GitHub API rate limit exceeded
```
**Solution**: Wait a few minutes and try again

### Profile Issues

#### Missing Essential Files
**Problem**: Claude configuration incomplete
```
❌ Cannot create profile - essential files are missing
```
**Solution**: 
- Ensure Claude is properly configured
- Use Claude at least once to generate config files
- Check that `~/.claude/` directory exists

#### Large Profiles
**Problem**: Profile exceeds GitHub's 10MB gist limit
```
❌ Profile is too large for GitHub Gist (>10MB)
```
**Solution**:
- Clean up `~/.claude/` directory
- Remove unnecessary files or cache
- Consider splitting into multiple profiles

#### Corrupted Profile
**Problem**: Profile verification fails
```
❌ Cannot restore profile - verification failed
```
**Solution**:
- Use `--verify` to check profile integrity
- Create a new backup with `--store`
- Check if the profile was created on a different platform

### Platform-Specific Issues

#### macOS Keychain Access
**Problem**: Cannot access Keychain
```
⚠️ No credentials found in macOS Keychain
```
**Solution**:
- Ensure Claude has been used at least once
- Check Keychain Access app for "Claude Code-credentials"
- Grant terminal access to Keychain if prompted

#### Linux Missing unzip
**Problem**: unzip command not found
```
📦 The unzip command is required but not installed
```
**Solution**:
```bash
# Ubuntu/Debian
sudo apt-get install unzip

# Alpine
apk add unzip

# RHEL/CentOS
sudo yum install unzip
```

### Network Issues

#### Connection Problems
**Problem**: Cannot connect to GitHub
```
🌐 Network error while accessing GitHub
```
**Solution**:
- Check internet connection
- Verify GitHub is accessible: `ping github.com`
- Check proxy settings if behind firewall

### File System Issues

#### Permission Denied
**Problem**: Cannot read/write Claude files
```
📝 Permission denied
```
**Solution**:
```bash
# Check permissions
ls -la ~/.claude/

# Fix ownership (if needed)
chown -R $USER:$USER ~/.claude
```

#### Disk Space
**Problem**: No space for extraction
```
💾 No space left on device
```
**Solution**:
- Free up disk space
- Use a different temp directory: `export TMPDIR=/path/to/space`

## Security Considerations

1. **Gist Privacy**: All profiles are stored as **secret** gists (not public)
2. **Credential Security**: 
   - macOS: Stored securely in Keychain
   - Linux: Stored in user-only readable file
   - Transit: Base64 encoded (not encrypted)
3. **GitHub Authentication**: Uses GitHub CLI's secure token storage
4. **File Permissions**: Restored files maintain appropriate permissions

## Troubleshooting

### Enable Debug Output
```bash
# Verbose mode for detailed logging
claude-profiles --store work --verbose

# Save debug output to file
claude-profiles --store work --verbose --log=debug.log
```

### Check GitHub Status
```bash
# Verify GitHub CLI authentication
gh auth status

# Test gist access
echo "test" | gh gist create -

# List your gists
gh gist list --limit 5
```

### Manual Gist Management
```bash
# View gist contents
gh gist list | grep claude-profiles
gh gist view <GIST_ID>

# Delete gist entirely (removes all profiles)
gh gist delete <GIST_ID>
```

### Common Solutions

1. **First Time Setup**:
   ```bash
   # 1. Install the tool (bun is faster)
   bun install -g @link-assistant/claude-profiles
   # or: npm install -g @link-assistant/claude-profiles

   # 2. Authenticate GitHub CLI
   gh auth login -s gist

   # 3. Create your first profile
   claude-profiles --store default

   # 4. List profiles to confirm
   claude-profiles --list
   ```

2. **Switching Between Profiles**:
   ```bash
   # Save current state
   claude-profiles --store current-work
   
   # Switch to different profile
   claude-profiles --restore personal
   
   # Later, switch back
   claude-profiles --restore current-work
   ```

3. **Migrating to New Machine**:
   ```bash
   # On old machine
   claude-profiles --store migration

   # On new machine (after installing and gh auth)
   bun install -g @link-assistant/claude-profiles
   claude-profiles --restore migration
   ```

## Technical Details

### Storage Format
- Profiles are stored as ZIP archives
- Archives are base64-encoded for gist compatibility
- Each profile is a separate file in the gist
- Gist description: "claude-profiles-backup"

### File Structure in Archive
```
profile.zip.base64
├── .claude/                        # Complete directory structure
│   ├── .credentials.json          # Linux credentials (if present)
│   ├── ide/                       # IDE lock files
│   ├── plugins/                   # Plugin configurations
│   │   ├── config.json
│   │   └── repos/
│   ├── projects/                  # Project conversations
│   │   └── [project-folders]/     # Individual project histories
│   ├── settings.json              # Claude settings
│   ├── shell-snapshots/           # Shell session snapshots
│   ├── statsig/                   # Usage statistics
│   └── todos/                     # Todo items
├── .claude.json                   # Main configuration
├── .claude.json.backup            # Configuration backup
└── .macos.credentials.json        # macOS Keychain export (see note below)
```

### macOS Credentials Handling

**Important Note about `.macos.credentials.json`**:
- This is an **internal file** created by the tool, not a Claude system file
- It only exists within the backup archive stored on GitHub Gist
- **Purpose**: Exports macOS Keychain credentials for cross-platform compatibility
- **On restore**:
  - **To macOS**: Credentials are restored directly to Keychain (file is not created on disk)
  - **To Linux**: Credentials are converted and saved as `~/.claude/.credentials.json`
- This file never appears in your local filesystem on macOS - credentials always stay in Keychain

### Dependencies
The tool uses dynamic loading via `use-m` for zero-install dependencies:
- `command-stream@0.7.0` - Shell command execution
- `yargs@17.7.2` - CLI argument parsing
- `archiver@7.0.1` - ZIP archive creation

## License

This project is released into the public domain under The Unlicense. See [LICENSE](LICENSE) file for details.

## Contributing

Contributions are welcome! Please feel free to submit issues or pull requests at:
https://github.com/link-assistant/claude-profiles

### Development Workflow

This project uses [Changesets](https://github.com/changesets/changesets) for version management and automated releases.

#### Making Changes

1. **Create a branch** for your changes:
   ```bash
   git checkout -b feature/my-feature
   ```

2. **Make your changes** and commit them

3. **Create a changeset** to document your changes:
   ```bash
   npm run changeset
   ```

   This will prompt you to:
   - Select the version bump type (patch/minor/major)
   - Provide a description of your changes

   A new file will be created in `.changeset/` directory.

4. **Commit the changeset** along with your changes:
   ```bash
   git add .changeset/
   git commit -m "Add changeset for my feature"
   ```

5. **Create a pull request** - the CI will validate that a changeset is present

#### Release Process

Releases are fully automated via GitHub Actions with OIDC trusted publishing to npm:

1. **Merge PR to main** - Once your PR with a changeset is merged:
   - The `release.yml` workflow automatically detects the changeset
   - It bumps the version in `package.json`
   - Updates `CHANGELOG.md` with your changes
   - Commits the version bump back to main
   - Continues publishing in the same workflow run; the bot's `GITHUB_TOKEN` push does not need to trigger another run
   - Publishes to npm using OIDC (no npm tokens needed!)
   - Creates a GitHub release with release notes

2. **Manual Releases** - Maintainers can also trigger releases manually via GitHub Actions:
   ```
   Actions → Checks and release → Run workflow
   ```
   Choose between:
   - **Instant Release**: Immediately bump version and publish
   - **Publish Existing Version**: Publish the version already committed in `package.json`, without a changeset or another bump
   - **Changeset PR**: Create a PR with changeset for review

Automatic releases and manual instant releases run from `main`, after automated checks pass. Manual `publish-existing` recovery publishes the selected workflow branch without writing a version commit, so release fixes can be verified before merging. Both paths check the actual package name and version on npm. A consumed changeset or an already published version is safe to retry. GitHub releases are created or updated only after the npm version has been verified.

#### Recovering an unpublished version

If `package.json` has a version that npm does not have (for example, committed `1.3.0` with only `1.2.3` on npm), recover it using **Checks and release → Run workflow → main → release_mode=publish-existing**. The `bump_type` input is ignored in this mode. This also repairs a failed publish after the version commit consumed its changeset. Use **instant**, `bump_type=patch` if you want a new version instead (for example, `1.3.0` → `1.3.1`).

Configure the package's trusted publisher before publishing. The package already exists, so an npm package administrator can register GitHub directly; a token-based bootstrap publish is optional:

```bash
# Run as an authenticated npm package administrator with a CLI supporting npm trust.
npm trust github @link-assistant/claude-profiles \
  --file release.yml --repo link-assistant/claude-profiles --allow-publish -y
```

Alternatively, open the package's npm settings and add a GitHub Actions trusted publisher with organization `link-assistant`, repository `claude-profiles`, workflow filename `release.yml`, no environment, and direct `npm publish` allowed. The workflow uses GitHub-hosted runners, Node 24, npm 11, and `id-token: write`. See [npm's trusted publishing documentation](https://docs.npmjs.com/trusted-publishers/).

If the repository's `NPM_TOKEN` secret has permission to administer trusted publishers, set `configure_trusted_publisher=true` on a manual recovery run. This runs the registration command before publishing. Leave `use_npm_token=false` to test OIDC immediately afterward; the administration credential is passed only to the registration step. Registration requiring interactive npm authentication must be completed from an authenticated administrator session.

If a bootstrap credential is necessary, add a granular npm token authorized for this package as the repository's `NPM_TOKEN` Actions secret. Dispatch the manual release with `use_npm_token=true` for that one run. The default is `false`; automatic releases never receive this secret. A failed authentication or registry lookup fails the release with an explicit error rather than reporting a successful publication.

After the bootstrap succeeds, configure trusted publishing, delete the temporary secret, and publish a **new** version with OIDC only:

```bash
gh secret delete NPM_TOKEN --repo link-assistant/claude-profiles
gh workflow run release.yml --repo link-assistant/claude-profiles --ref main \
  -f release_mode=instant -f bump_type=patch -F use_npm_token=false
```

Verify that this run succeeds, and check its exact version and provenance:

```bash
RELEASE_VERSION=1.3.1 # Replace with the exact version from the successful run
npm view "@link-assistant/claude-profiles@$RELEASE_VERSION" version dist.attestations --json
```

An already published version is skipped, so a `publish-existing` run for that same version does **not** prove OIDC authentication. A successful publish of a new version with the secret removed does. Keep the failed workflow logs when investigating recovery, and retry using `publish-existing` if the version was already committed.

For authentication failures, retry the manual workflow with `debug=true`. This enables npm's verbose OIDC diagnostics and reports whether an Actions OIDC request and npm token are available, without printing credential values. Diagnostics are disabled by default; local script runs can enable them with `DEBUG=1`.

#### Version Bump Guidelines

- **Patch** (0.0.x): Bug fixes, minor improvements, documentation
- **Minor** (0.x.0): New features, non-breaking changes
- **Major** (x.0.0): Breaking changes, major rewrites

### CI/CD Pipeline

The project uses GitHub Actions for continuous integration and deployment:

- **PR Checks**: Validates changesets, syntax, and offline release regression tests on Node.js 18, 20, 22 (`npm ci && npm test`)
- **Automated Releases**: Versions changesets on merge to main and checks for unpublished committed versions on every main push
- **OIDC Publishing**: Secure, token-free publishing to npm registry
- **Optional bootstrap credential**: Manual releases can opt in to a temporary token; OIDC remains the default

## Support

For issues, questions, or feature requests, please open an issue on GitHub:
https://github.com/link-assistant/claude-profiles/issues
