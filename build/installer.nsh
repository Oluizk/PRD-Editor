; PRD Editor — custom NSIS includes
; Registers the app under "Open With" / Applications for .md/.markdown/.txt
; so Windows shows it in the right-click "Open with" context menu.

!macro customInstall
  ; --- Register the application under HKCU\Software\Classes\Applications ---
  WriteRegStr HKCU "Software\Classes\Applications\${PRODUCT_FILENAME}.exe" "FriendlyAppName" "${PRODUCT_NAME}"
  WriteRegStr HKCU "Software\Classes\Applications\${PRODUCT_FILENAME}.exe\shell\open\command" "" '"$INSTDIR\${PRODUCT_FILENAME}.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\Applications\${PRODUCT_FILENAME}.exe\SupportedTypes" ".md" ""
  WriteRegStr HKCU "Software\Classes\Applications\${PRODUCT_FILENAME}.exe\SupportedTypes" ".markdown" ""
  WriteRegStr HKCU "Software\Classes\Applications\${PRODUCT_FILENAME}.exe\SupportedTypes" ".txt" ""

  ; --- ProgID for our document class ---
  WriteRegStr HKCU "Software\Classes\PRDEditor.Document" "" "Markdown Document"
  WriteRegStr HKCU "Software\Classes\PRDEditor.Document\DefaultIcon" "" "$INSTDIR\${PRODUCT_FILENAME}.exe,0"
  WriteRegStr HKCU "Software\Classes\PRDEditor.Document\shell\open\command" "" '"$INSTDIR\${PRODUCT_FILENAME}.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\PRDEditor.Document\shell\edit\command" "" '"$INSTDIR\${PRODUCT_FILENAME}.exe" "%1"'

  ; --- Hint OpenWithProgids so the entry appears in the "Open with" submenu ---
  WriteRegStr HKCU "Software\Classes\.md\OpenWithProgids" "PRDEditor.Document" ""
  WriteRegStr HKCU "Software\Classes\.markdown\OpenWithProgids" "PRDEditor.Document" ""
  WriteRegStr HKCU "Software\Classes\.txt\OpenWithProgids" "PRDEditor.Document" ""

  ; --- Registered application listing ---
  WriteRegStr HKCU "Software\RegisteredApplications" "${PRODUCT_NAME}" "Software\Clients\StartMenuInternet\${PRODUCT_NAME}\Capabilities"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\${PRODUCT_NAME}\Capabilities" "ApplicationName" "${PRODUCT_NAME}"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\${PRODUCT_NAME}\Capabilities" "ApplicationDescription" "Editor markdown leve com WYSIWYG e modos Markdown/Code."
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\${PRODUCT_NAME}\Capabilities\FileAssociations" ".md" "PRDEditor.Document"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\${PRODUCT_NAME}\Capabilities\FileAssociations" ".markdown" "PRDEditor.Document"
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\Applications\${PRODUCT_FILENAME}.exe"
  DeleteRegKey HKCU "Software\Classes\PRDEditor.Document"
  DeleteRegValue HKCU "Software\Classes\.md\OpenWithProgids" "PRDEditor.Document"
  DeleteRegValue HKCU "Software\Classes\.markdown\OpenWithProgids" "PRDEditor.Document"
  DeleteRegValue HKCU "Software\Classes\.txt\OpenWithProgids" "PRDEditor.Document"
  DeleteRegValue HKCU "Software\RegisteredApplications" "${PRODUCT_NAME}"
  DeleteRegKey HKCU "Software\Clients\StartMenuInternet\${PRODUCT_NAME}"
!macroend
