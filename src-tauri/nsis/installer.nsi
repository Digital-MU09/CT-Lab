; CT Lab — VLC-Style Windows Installer (NSIS MUI2)
; Exact 4-Step Workflow:
;   1. Language Selection (MUI_LANGDLL_DISPLAY)
;   2. Installation Location (Default: C:\Program Files\CT Lab)
;   3. Installation Progress (MUI_PAGE_INSTFILES)
;   4. Installation Complete (Finish + Open CT Lab)

Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"

!define PRODUCT_NAME "CT Lab"
!define PRODUCT_FULL_NAME "CT Lab — Computation Theory Lab"
!define PRODUCT_VERSION "{{version}}"
!define MAINBINARYNAME "{{main_binary_name}}"
!define UNINSTALLER_NAME "uninstall.exe"
!define REG_UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PRODUCT_NAME}"

Name "${PRODUCT_NAME}"
OutFile "{{out_file}}"
InstallDir "$PROGRAMFILES64\CT Lab"
InstallDirRegKey HKLM "${REG_UNINSTALL_KEY}" "InstallLocation"
RequestExecutionLevel admin
ShowInstDetails hide
ShowUninstDetails hide

; Classic Windows Setup / Uninstall Icon & VLC-style Header/Sidebar Bitmaps
!define MUI_ICON "{{installer_icon}}"
!define MUI_UNICON "{{installer_icon}}"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "{{header_image}}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "{{sidebar_image}}"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "{{sidebar_image}}"

; Keep classic Windows setup look without extra promotional elements
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_NOAUTOCLOSE
!define MUI_FINISHPAGE_TITLE "Completing CT Lab Setup"
!define MUI_FINISHPAGE_TEXT "${PRODUCT_FULL_NAME} has been installed in:$\r$\n$INSTDIR$\r$\n$\r$\nClick Finish to close Setup."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${MAINBINARYNAME}.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open CT Lab"

; ============================================================================
; EXACT 4-STEP WORKFLOW (No Welcome, No License, No Components)
; ============================================================================
; STEP 2 — Installation Location
!insertmacro MUI_PAGE_DIRECTORY
; STEP 3 — Installation Progress
!insertmacro MUI_PAGE_INSTFILES
; STEP 4 — Installation Complete
!insertmacro MUI_PAGE_FINISH

; Uninstaller Pages
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; Languages (STEP 1 — Language Selection shown in .onInit)
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Arabic"

Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
FunctionEnd

Section "Install"
  SetOutPath "$INSTDIR"

  ; Install Tauri application binary and resources
  File "{{main_binary_path}}"
  {{#each resources}}
  File /r "{{this}}"
  {{/each}}

  ; Create uninstaller with the same classic setup icon
  WriteUninstaller "$INSTDIR\${UNINSTALLER_NAME}"

  ; Start Menu & Desktop shortcuts for CT Lab
  CreateDirectory "$SMPROGRAMS\${PRODUCT_NAME}"
  CreateShortcut "$SMPROGRAMS\${PRODUCT_NAME}\${PRODUCT_NAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
  CreateShortcut "$SMPROGRAMS\${PRODUCT_NAME}\Uninstall ${PRODUCT_NAME}.lnk" "$INSTDIR\${UNINSTALLER_NAME}" "" "$INSTDIR\${UNINSTALLER_NAME}" 0
  CreateShortcut "$DESKTOP\${PRODUCT_NAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0

  ; Add/Remove Programs registration
  WriteRegStr HKLM "${REG_UNINSTALL_KEY}" "DisplayName" "${PRODUCT_FULL_NAME}"
  WriteRegStr HKLM "${REG_UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\${UNINSTALLER_NAME}"'
  WriteRegStr HKLM "${REG_UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${REG_UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\${MAINBINARYNAME}.exe"
  WriteRegStr HKLM "${REG_UNINSTALL_KEY}" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegDWORD HKLM "${REG_UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKLM "${REG_UNINSTALL_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\${PRODUCT_NAME}.lnk"
  Delete "$SMPROGRAMS\${PRODUCT_NAME}\${PRODUCT_NAME}.lnk"
  Delete "$SMPROGRAMS\${PRODUCT_NAME}\Uninstall ${PRODUCT_NAME}.lnk"
  RMDir "$SMPROGRAMS\${PRODUCT_NAME}"

  Delete "$INSTDIR\${MAINBINARYNAME}.exe"
  Delete "$INSTDIR\${UNINSTALLER_NAME}"
  RMDir /r "$INSTDIR"

  DeleteRegKey HKLM "${REG_UNINSTALL_KEY}"
SectionEnd
