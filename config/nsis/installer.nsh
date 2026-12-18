;
; Installer customisations for the starter app.
;
; electron-builder injects this file into the NSIS script it generates (see
; `nsis.include` in `config/electron-builder.yml`). It adds one page after the
; install-directory page with an optional "Pin to taskbar" checkbox, and it
; replaces the installer's slow process check (see customCheckAppRunning below).
;
; Pinning goes through StdUtils' shell-verb helper. StdUtils runs the verb as the
; interactive user, so it also works for per-machine installs where the installer
; itself runs elevated. The verb fails (instead of writing a shortcut by hand)
; when policy or the Start menu settings block pinning; that is reported in the
; install log and the install continues.
;
; Replace "App Template" with the real product name when starting a new project.
;

!include "nsDialogs.nsh"
!include "nsProcess.nsh"

;
; electron-builder's stock "is the app running?" check first launches PowerShell
; twice (IS_POWERSHELL_AVAILABLE) and then once more per process lookup, which
; costs about two seconds on every install before a single file is written.
; Defining customCheckAppRunning replaces that with the nsProcess plugin, which
; answers from a process snapshot. Silent installs and updates close the app
; instead of asking, like the stock check does. nsProcess matches on the image
; name, which is what electron-builder's own non-PowerShell fallback does too.
;
!macro customCheckAppRunning
  ${nsProcess::FindProcess} "${APP_EXECUTABLE_FILENAME}" $R0
  ${if} $R0 == 0
    ${ifNot} ${Silent}
      MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(appRunning)" /SD IDOK IDOK appStopRunning
      Quit
    ${endif}

    appStopRunning:
    ${nsProcess::CloseProcess} "${APP_EXECUTABLE_FILENAME}" $R0
    Sleep 300
    ${nsProcess::FindProcess} "${APP_EXECUTABLE_FILENAME}" $R0
    ${if} $R0 == 0
      ; Give the app a moment to shut down before forcing it.
      Sleep 1000
      ${nsProcess::FindProcess} "${APP_EXECUTABLE_FILENAME}" $R0
      ${if} $R0 == 0
        ${nsProcess::KillProcess} "${APP_EXECUTABLE_FILENAME}" $R0
        Sleep 300
      ${endif}
    ${endif}
  ${endif}
!macroend

; The uninstaller compiles this include too, without the custom page, so the
; page variables would be unused there (a warning, and warnings are errors).
!ifndef BUILD_UNINSTALLER
Var taskbarPinCheckbox
Var taskbarPinState
!endif

;
; This macro is expanded inside electron-builder's assisted installer, after
; MUI2 and the NSIS plugins are registered. The page functions must live inside
; it: a top-level Function in a custom include is compiled before those are
; available, so `MUI_HEADER_TEXT` and `${isUpdated}` would fail there.
;
!macro customPageAfterChangeDir
  Page custom taskbarPinPageCreate taskbarPinPageLeave

  Function taskbarPinPageCreate
    ; Updates and silent installs reuse the existing shortcuts; no page for them.
    ${if} ${isUpdated}
      Abort
    ${endif}

    !insertmacro MUI_HEADER_TEXT "Shortcuts" "Choose where App Template appears."

    nsDialogs::Create 1018
    Pop $0
    ${if} $0 == error
      Abort
    ${endif}

    ${NSD_CreateCheckbox} 0 0u 100% 12u "Pin App Template to the taskbar"
    Pop $taskbarPinCheckbox
    ${NSD_SetState} $taskbarPinCheckbox ${BST_UNCHECKED}

    nsDialogs::Show
  FunctionEnd

  Function taskbarPinPageLeave
    ${NSD_GetState} $taskbarPinCheckbox $taskbarPinState
  FunctionEnd
!macroend

!macro customInstall
  ${if} $taskbarPinState == ${BST_CHECKED}
    ${StdUtils.InvokeShellVerb} $0 "$INSTDIR" "${APP_EXECUTABLE_FILENAME}" ${StdUtils.Const.ShellVerb.PinToTaskbar}
    DetailPrint "Pin to taskbar: $0"
  ${endif}
!macroend

!macro customUnInstall
  ; An update runs the previous uninstaller too, so only unpin on a real
  ; uninstall, otherwise every update would drop the user's pin.
  ${ifNot} ${isUpdated}
    ${StdUtils.InvokeShellVerb} $0 "$INSTDIR" "${APP_EXECUTABLE_FILENAME}" ${StdUtils.Const.ShellVerb.UnpinFromTaskbar}
  ${endif}
!macroend
