; Installationsordner und Autostart-Eintrag ("Mit dem Slicer starten") pflegen.
; SlicERP hieß bis Version 1.3.3 anders. Der alte Name steht hier nur zusammengesetzt (Register $R9),
; damit er nirgends mehr als Text auftaucht. Öffentliche Fassung: APP_FILENAME "slicerp", eigene: "druckkalkulator-desktop".

!define RUN_KEY "Software\Microsoft\Windows\CurrentVersion\Run"
!define RUN_OK_KEY "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run"

!if "${APP_FILENAME}" == "slicerp"
  !define AUTOSTART "SlicERP Public"
  !define AUTOSTART_ALT "$R9 Public"
!else
  !define AUTOSTART "SlicERP"
  !define AUTOSTART_ALT "electron.app.$R9"
!endif

!macro alterName
  StrCpy $R9 "3D"
  StrCpy $R9 "$R9-ERP"
!macroend

; Öffentliche Fassung: Update aus dem alten Ordner ...\Programs\<alter Name> in ...\Programs\slicerp verlegen.
; Der alte Ordner wird danach vom alten Deinstallationsprogramm geleert (Ort steht in der Registry).
!macro customInit
  !if "${APP_FILENAME}" == "slicerp"
    !insertmacro alterName
    StrCpy $R8 $INSTDIR "" -7
    ${if} $R8 == "\$R9"
      ; noch laufendes altes Programm beenden, die Prüfung des Installers sieht nur den neuen Ordner
      nsExec::Exec `"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -C "Get-CimInstance Win32_Process | ? {$$_.Path -and $$_.Path.StartsWith('$INSTDIR\', 'CurrentCultureIgnoreCase')} | % { Stop-Process -Id $$_.ProcessId -Force }"`
      Pop $0
      Sleep 1000
      StrCpy $R7 $INSTDIR -7
      StrCpy $INSTDIR "$R7\${APP_FILENAME}"
    ${endIf}
  !endif
!macroend

; Beim Installieren: Autostart-Eintrag unter altem Namen auf den neuen Namen und das neue Programm umstellen
!macro customInstall
  !insertmacro alterName
  ReadRegStr $0 HKCU "${RUN_KEY}" "${AUTOSTART_ALT}"
  ${if} $0 != ""
    DeleteRegValue HKCU "${RUN_KEY}" "${AUTOSTART_ALT}"
    DeleteRegValue HKCU "${RUN_OK_KEY}" "${AUTOSTART_ALT}"
    WriteRegStr HKCU "${RUN_KEY}" "${AUTOSTART}" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --hintergrund'
  ${endIf}
!macroend

; Beim Deinstallieren entfernen – aber nur, wenn er zu genau dieser Installation gehört und es kein Update ist.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    ReadRegStr $0 HKCU "${RUN_KEY}" "${AUTOSTART}"
    ${if} $0 == '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --hintergrund'
      DeleteRegValue HKCU "${RUN_KEY}" "${AUTOSTART}"
      DeleteRegValue HKCU "${RUN_OK_KEY}" "${AUTOSTART}"
    ${endIf}
  ${endIf}
!macroend
