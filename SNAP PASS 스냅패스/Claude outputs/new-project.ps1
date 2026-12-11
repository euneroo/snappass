<#
  새 프로젝트 폴더 세팅 (프로젝트 폴더 시스템.md 참고)

  사용 예:
    powershell -ExecutionPolicy Bypass -File "new-project.ps1" -Name snappass -Title "SNAP PASS 스냅패스"
    powershell -ExecutionPolicy Bypass -File "new-project.ps1" -Name myapp -Title "마이앱" -RepoUrl https://github.com/아이디/myapp.git

  하는 일 (이미 있는 것은 건드리지 않음. 여러 번 실행해도 안전):
    1. 개발 폴더 C:\{Name} 준비 (RepoUrl이 있으면 clone, 없으면 git init) + docs 폴더
    2. 옵시디언 8. 프로젝트\{Title} 폴더, 메모 폴더, 프로젝트 홈.md
    3. 옵시디언 기획문서 → C:\{Name}\docs 정션
    4. 바탕화면\프로젝트 자료\{Title} 와 하위 폴더
    5. package.json 이 있으면 (개발 도구로 프로젝트를 만든 뒤) 리포 루트에 CLAUDE.md 추가
    6. 이 스크립트와 가이드 문서를 8. 프로젝트\_시스템 에 복사
#>
param(
  [Parameter(Mandatory = $true)][string]$Name,
  [Parameter(Mandatory = $true)][string]$Title,
  [string]$RepoUrl = ""
)

$ErrorActionPreference = "Stop"

# ---------- 내 PC 경로 설정 (바뀌면 여기만 고치기) ----------
$DevRoot    = "C:\"
$Vault      = "C:\Users\user\Desktop\IT WORKSPACE"
$ProjectsIn = "8. 프로젝트"
$AssetsRoot = "C:\Users\user\Desktop\프로젝트 자료"
$AssetSubs  = @("01 원본", "02 시안", "03 발표", "04 스크린샷")
# -------------------------------------------------------------

if ($Name -notmatch '^[a-z0-9][a-z0-9-]*$') {
  throw "Name 은 영문 소문자, 숫자, - 만 쓸 수 있어요. 예: snappass"
}
if (-not (Test-Path -LiteralPath $Vault)) {
  throw "옵시디언 볼트를 찾을 수 없어요: $Vault (스크립트 위쪽 경로 설정을 확인하세요)"
}

$Repo     = Join-Path $DevRoot $Name
$Docs     = Join-Path $Repo "docs"
$ProjRoot = Join-Path $Vault $ProjectsIn
$ProjDir  = Join-Path $ProjRoot $Title
$LinkDir  = Join-Path $ProjDir "기획문서"
$MemoDir  = Join-Path $ProjDir "메모"
$AssetDir = Join-Path $AssetsRoot $Title
$SysDir   = Join-Path $ProjRoot "_시스템"
$Utf8     = New-Object System.Text.UTF8Encoding($false)

function Ensure-Dir([string]$Path) {
  if (-not (Test-Path -LiteralPath $Path)) {
    New-Item -ItemType Directory -Path $Path | Out-Null
    Write-Host "  + 폴더: $Path" -ForegroundColor Green
  }
}

function Write-IfMissing([string]$Path, [string]$Text) {
  if (Test-Path -LiteralPath $Path) {
    Write-Host "  = 이미 있음: $Path" -ForegroundColor DarkGray
  } else {
    [System.IO.File]::WriteAllText($Path, $Text, $Utf8)
    Write-Host "  + 파일: $Path" -ForegroundColor Green
  }
}

function Fill([string]$Template) {
  return $Template.Replace("{NAME}", $Name).Replace("{TITLE}", $Title).Replace("{REPO}", $Repo).Replace("{ASSETS}", $AssetDir).Replace("{PROJDIR}", $ProjDir).Replace("{REPOURL}", $(if ($RepoUrl) { $RepoUrl } else { "(아직 없음)" }))
}

# ---------- 템플릿 ----------
$ClaudeAiInstructions = @'
이 프로젝트의 파일 위치 규칙:
- 기획 문서 원본: {REPO}\docs (GitHub 리포의 docs/). 옵시디언에서는 "8. 프로젝트\{TITLE}\기획문서"로 보인다(정션).
- 비공개 메모: {PROJDIR}\메모 (리포에 안 올라감)
- 사진·시안: {ASSETS}
- 코드: {REPO}
- 이 claude.ai 프로젝트의 문서(claude/)는 사본이다.
규칙:
- 문서 작업 전에 {REPO}\docs 의 최신본을 읽는다. 정션(기획문서) 경로가 아니라 리포 경로로 접근한다.
- 문서를 고치면 리포 docs/에 저장하고, 이 프로젝트 문서에도 같은 내용을 저장한다.
- 리포에 못 쓰면(PC 꺼짐 등) 프로젝트 문서에만 저장하고 답변 끝에 "리포 미반영: 문서명"을 적는다.
- docs/는 공개된다. 과제 원문, 개인 정보, 비밀 키는 메모/나 .env에 둔다.
- 커밋·push는 내가 요청할 때만 한다.
- .obsidian 폴더와 다른 공부 노트 폴더는 건드리지 않는다.
'@

$HomeTop = @'
# {TITLE}

| 종류 | 위치 |
|---|---|
| 기획 문서 (공개, git) | [[기획문서]] → `{REPO}\docs` |
| 메모 (비공개) | `메모/` |
| 사진·시안 | `{ASSETS}` |
| 코드 | `{REPO}` |
| GitHub | {REPOURL} |
| claude.ai 프로젝트 | (주소 붙여넣기) |

## claude.ai 프로젝트 지침 (복사해서 붙여넣기)
'@
$Fence  = '```'
$HomeMd = $HomeTop + "`r`n`r`n" + $Fence + "`r`n" + $ClaudeAiInstructions + "`r`n" + $Fence + "`r`n"

$DocsReadme = @'
# {TITLE} 기획 문서

이 폴더는 기획 문서의 원본이다. 옵시디언에서는 "8. 프로젝트\{TITLE}\기획문서"로 연결되어 보인다.
이 폴더는 공개 리포에 올라간다. 비공개 메모는 옵시디언의 메모/ 폴더에 둔다.
'@

$ClaudeMd = @'
# {TITLE}

## 파일 위치
- 기획 문서 원본: docs/ (옵시디언에서 "8. 프로젝트\{TITLE}\기획문서"로 연결되어 보임)
- 비공개 메모: {PROJDIR}\메모 (리포 밖)
- 사진·시안: {ASSETS} (리포 밖)

## 규칙
- 기획 문서(docs/)를 바꾸는 코드 변경이면 docs/도 같이 고친다.
- docs/는 공개된다. 과제 원문, 개인 정보, 비밀 키를 넣지 않는다.
- 비밀 키는 .env에만 두고 커밋하지 않는다. 새 환경 변수는 .env.example에 이름만 추가한다.
- 커밋·push는 요청받았을 때만 한다.
'@

# ---------- 1. 개발 폴더 ----------
Write-Host "`n[1] 개발 폴더: $Repo"
$HasGit = [bool](Get-Command git -ErrorAction SilentlyContinue)
if (-not (Test-Path -LiteralPath $Repo)) {
  if ($RepoUrl -and $HasGit) {
    git clone $RepoUrl $Repo
  } else {
    Ensure-Dir $Repo
    if ($HasGit) { git -C $Repo init | Out-Null; Write-Host "  + git init" -ForegroundColor Green }
  }
} elseif (-not (Test-Path -LiteralPath (Join-Path $Repo ".git"))) {
  Write-Host "  ! 폴더는 있지만 git 리포가 아니에요. 필요하면 직접 git init 하세요." -ForegroundColor Yellow
}
if (-not $HasGit) { Write-Host "  ! git 이 설치되어 있지 않아요. https://git-scm.com 에서 설치하세요." -ForegroundColor Yellow }
Ensure-Dir $Docs
Write-IfMissing (Join-Path $Docs "README.md") (Fill $DocsReadme)

# ---------- 2. 옵시디언 폴더 ----------
Write-Host "`n[2] 옵시디언: $ProjDir"
Ensure-Dir $ProjRoot
Ensure-Dir $ProjDir
Ensure-Dir $MemoDir
Write-IfMissing (Join-Path $ProjDir "프로젝트 홈.md") (Fill $HomeMd)

# ---------- 3. 정션 ----------
Write-Host "`n[3] 정션: 기획문서 → $Docs"
if (Test-Path -LiteralPath $LinkDir) {
  $Item = Get-Item -LiteralPath $LinkDir -Force
  if ($Item.LinkType -eq "Junction") {
    Write-Host "  = 이미 연결됨 → $($Item.Target)" -ForegroundColor DarkGray
  } else {
    Write-Host "  ! '기획문서'가 일반 폴더로 이미 있어요. 안의 문서를 $Docs 로 옮기고 빈 폴더를 지운 뒤 다시 실행하세요." -ForegroundColor Yellow
  }
} else {
  New-Item -ItemType Junction -Path $LinkDir -Target $Docs | Out-Null
  Write-Host "  + 정션 생성" -ForegroundColor Green
}

# ---------- 4. 자료 폴더 ----------
Write-Host "`n[4] 자료: $AssetDir"
Ensure-Dir $AssetsRoot
Ensure-Dir $AssetDir
foreach ($Sub in $AssetSubs) { Ensure-Dir (Join-Path $AssetDir $Sub) }

# ---------- 5. CLAUDE.md ----------
Write-Host "`n[5] CLAUDE.md"
if (Test-Path -LiteralPath (Join-Path $Repo "package.json")) {
  Write-IfMissing (Join-Path $Repo "CLAUDE.md") (Fill $ClaudeMd)
} else {
  Write-Host "  - 아직 package.json 이 없어요. 개발 도구로 프로젝트를 만든 뒤 이 스크립트를 한 번 더 실행하세요." -ForegroundColor DarkGray
}

# ---------- 6. 시스템 파일 복사 ----------
Write-Host "`n[6] 시스템 파일: $SysDir"
Ensure-Dir $SysDir
$Here = Split-Path -Parent $PSCommandPath
if ($Here -ne $SysDir) {
  foreach ($F in @("new-project.ps1", "프로젝트 폴더 시스템.md")) {
    $Src = Join-Path $Here $F
    $Dst = Join-Path $SysDir $F
    if ((Test-Path -LiteralPath $Src) -and -not (Test-Path -LiteralPath $Dst)) {
      Copy-Item -LiteralPath $Src -Destination $Dst
      Write-Host "  + 복사: $Dst" -ForegroundColor Green
    }
  }
}

# ---------- 끝 ----------
Write-Host "`n완료. claude.ai 프로젝트 지침은 아래를 복사하세요 (프로젝트 홈.md 에도 있어요):`n" -ForegroundColor Cyan
Write-Host (Fill $ClaudeAiInstructions)
