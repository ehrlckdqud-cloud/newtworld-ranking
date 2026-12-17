# 뉴트월드 안드로이드 개발판

저장소 루트에서 `python -m http.server 8765 --bind 127.0.0.1`를 실행하고 PC에서 http://localhost:8765/app-preview/ 를 엽니다. 갤럭시는 USB 디버깅을 켜고 `adb reverse tcp:8765 tcp:8765`를 실행한 뒤 개발용 APK를 설치합니다. PC와 갤럭시는 같은 소스를 읽으며 새로고침 또는 앱 재실행으로 수정 사항을 확인합니다.

Android Studio에서 android 폴더를 열거나 JDK 17, Android SDK 35, Gradle 8.9 환경에서 `gradle :app:assembleDebug`를 실행합니다. 개발판에는 핀볼과 연못 진입 화면이 있습니다. 배포용 게임 자산 패키징과 나머지 세 게임 연동 전에는 release 빌드를 배포하지 마세요.
