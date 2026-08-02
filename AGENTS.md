create pkgi (PacKaGe Install). main usage is for README.md / docs where you need which commands to use for which distro when installing packages

## Requirement

`just cache` must work locally

1. queries and caches package install info (`just cache`) daily into github artifact in github CI, and use latest artifact to release that
2. design system: mimic https://github.com/scarf005/md, prefer classless semantic tag
3. UI: a single prompt that efficiently searches what command you need to install that package, e.g

```
$ libdbus-1.so.3

sudo apt install libdbus-1-3    # Ubuntu
sudo apt install libdbus-1-3    # Debian
sudo dnf install dbus-libs      # Fedora
sudo pacman -S dbus             # Arch
sudo apk add dbus-libs          # Alpine
sudo zypper install libdbus-1-3 # openSUSE
sudo emerge sys-apps/dbus       # Gentoo
```


4. add a setting (gear icon) where you can control which distro to show and hide
5. also add svg table support
6. needs to handle installing multiple packages, see https://docs.cataclysmbn.org/dev/guides/building/cmake/ for what it means 