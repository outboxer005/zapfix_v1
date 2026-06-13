!macro NSIS_HOOK_POSTINSTALL
  EnVar::SetHKCU
  EnVar::AddValue "Path" "C:\Windows\System32\WindowsPowerShell\v1.0"
  EnVar::AddValue "Path" "$INSTDIR"
!macroend
