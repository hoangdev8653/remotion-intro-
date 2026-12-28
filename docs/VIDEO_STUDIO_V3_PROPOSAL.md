# Đề xuất nâng cấp AI Video Studio V3

**Phạm vi:** Đề xuất nâng cấp trên mã nguồn V2 hiện có trong workspace.
**Trạng thái:** Đã triển khai các cải tiến về scene tĩnh, beat/layer inspection, đa dạng hoá dựng và contact sheet; các phần còn lại của đề xuất V3 vẫn là roadmap | 28/12/2026

Đã có trong code: schemaVersion 3 với migration helper, layer image/text/shape/line/overlay, render theo frame, kiểm tra thời gian/vùng canvas/asset, beat map từ SRT/VTT cue và AI Director có thể căn layer theo beat rồi xuất layer tùy chọn. Bốn cải tiến được triển khai trong lượt này: cảnh báo khoảng tĩnh dài hơn 4,5 giây (có thể ghi lý do để giữ tĩnh có chủ ý), lane Beat/Layer và trạng thái đang hiện trong preview, cảnh báo cùng điều chỉnh planner để giảm lặp, và contact sheet PNG từ tối đa 24 frame đại diện của mỗi bản render hoàn tất. Contact sheet hiện được tạo sau render để phản ánh đúng đầu ra MP4. Adapter AI ngoài, đo overflow bằng pixel và benchmark vẫn là việc tiếp theo.

## Trạng thái các cải tiến được triển khai

1. **Cảnh tĩnh quá lâu:** quality check ước lượng khoảng cách lớn nhất giữa các sự kiện thị giác đã khai báo (caption cue, layer và một số scene động). Mặc định cảnh báo khi khoảng này vượt 4.500 ms. Cảnh có chủ ý tĩnh được miễn khi bật `allowStatic` và nhập `staticReason` trong editor. Đây là kiểm tra cấu trúc plan, không phải phân tích pixel của video.
2. **Beat và layer:** timeline có lane Beat cắt cue theo scene và lane Layer theo thời gian hiển thị. Khi scrub preview, vùng thông tin scene nêu beat và layer đang hoạt động.
3. **Đa dạng hoá:** planner quy tắc tránh lặp layout liền kề và ưu tiên motion khác trong khả năng scene; AI Director cũng được hướng dẫn đổi lựa chọn khi có phương án hợp lệ. Quality check báo chuỗi layout lặp từ 2 scene, motion lặp từ 3 scene và loại scene lặp từ 4 scene.
4. **Contact sheet:** ở render đã hoàn tất, nút “Tạo contact sheet” lấy frame giữa mỗi scene, tối đa 24 scene, ghép thành PNG có thể xem và tải xuống. Vì dùng MP4 đầu ra, thao tác này cần render hoàn tất trước.

## 1. Bối cảnh và mục tiêu

Video Studio V2 hiện có VideoPlan schemaVersion 2, 8 loại scene, scene registry với 26 layout ID, timeline compiler, nhập media/SRT/VTT, quality checks xác định, AI workflow qua Ollama và render queue. Tuy nhiên, video có thể còn tĩnh, lặp bố cục và chưa khai thác hiệu quả các element, motion, transition theo ngữ nghĩa. Máy tính người dùng có tài nguyên hạn chế.

V3 hướng đến AI Video Director: AI quyết định cách dựng; Remotion thực thi kế hoạch có cấu trúc; người dùng tạo ảnh, voice và SRT bên ngoài. Không xây dựng hệ thống tạo ảnh, TTS, Whisper local hoặc editor đa track kiểu CapCut trong phạm vi này.

### Nguyên tắc

-   Hardcode công cụ dựng, không hardcode cách dựng theo chủ đề.
-   Tận dụng 8 loại scene và 26 layout ID đang có trong `src/v2/registry/scenes.ts`; coi đây là registry scene/layout, không phải capability catalog tổng quát.
-   Ưu tiên chuyển động có mục đích, không tăng số hiệu ứng một cách máy móc.
-   Giữ khả năng render xác định theo frame, tương thích preview/export và giới hạn phần cứng.
-   AI chỉ xuất dữ liệu được kiểm tra; không sinh hoặc thực thi React/JavaScript tùy ý.

## 2. Quy trình người dùng

``` mermaid
flowchart TD
 A[Chủ đề hoặc kịch bản] --> B[AI phân tích và tạo storyboard]
 B --> C[Prompt ảnh theo shot]
 B --> D[Kịch bản voice]
 C --> E[Người dùng tạo và import ảnh]
 D --> F[Người dùng tạo voice và SRT]
 E --> G[AI Director lập kế hoạch dựng]
 F --> G
 G --> H[Validate và Quality Check]
 H --> I[Preview và chỉnh sửa]
 I --> J[Render MP4]
 H -->|Lỗi| G
```

Hiện trạng V2 đã có tạo script/storyboard và prompt ảnh qua Ollama, nhập asset và SRT/VTT, cùng lock theo scene/trường. V3 đề xuất bổ sung ID shot ổn định và mapping asset theo ID; đây là thay đổi mới, chưa có trong hợp đồng V2. Thời lượng cần được chốt từ voice và caption timestamps, còn SRT chỉ cung cấp timestamp theo cue, không cung cấp căn chỉnh từng từ.

## 3. Kiến trúc đề xuất

  ------------------------------------------------------------------------------------------
  Module                              Trách nhiệm
  ----------------------------------- ------------------------------------------------------
  Creative Capability Registry        Danh mục công cụ và điều kiện sử dụng

  Story Analyzer                      Phân tích ý nghĩa, cảm xúc, nhịp, trọng tâm

  Visual Director                     Chọn scene, layout, layer, motion, transition

  Visual Beat Planner                 Ánh xạ lời thoại thành sự kiện thị giác

  Layer Renderer                      Render layer và animation theo frame

  Plan Validator                      Kiểm tra schema, asset, thời gian, giới hạn hiệu ứng

  Quality Reviewer                    Phát hiện lặp, tĩnh, lỗi bố cục và đề xuất sửa

  External AI Adapter                 Adapter tùy chọn: export context, import JSON và diff
  ------------------------------------------------------------------------------------------

Các module AI là trách nhiệm logic, không bắt buộc chạy nhiều model hoặc nhiều lượt gọi. Có thể dùng một lượt AI cho storyboard và một lượt cho kế hoạch dựng cuối, chia nhỏ theo nhóm scene nếu context quá lớn.

## 4. Creative Capability Registry

Mở rộng registry hiện có thay vì tạo danh mục trùng lặp. Catalog hiện tại (`videoCapabilities`) chỉ mô tả một số element, background, motion, transition và audio; chưa có schema tham số, compatibility matrix, cost hoặc fallback. V3 nên bổ sung metadata theo từng capability được renderer hỗ trợ. Chỉ quảng bá capability đã có renderer và test.

``` json
{
  "id": "slow-push-in",
  "category": "camera",
  "description": "Tiến nhẹ vào chủ thể để tăng tập trung",
  "bestFor": ["reflection", "reveal", "storytelling"],
  "avoidFor": ["dense-text"],
  "minDurationMs": 1500,
  "performanceCost": "low",
  "compatibleAssets": ["image", "video"],
  "params": {"scaleMin": 1, "scaleMax": 1.2}
}
```

ID và tham số trên là ví dụ đề xuất, cần đối chiếu registry thực tế.

  -----------------------------------------------------------------------------------------------
  Nhóm                                Ưu tiên bổ sung
  ----------------------------------- -----------------------------------------------------------
  Scene                               Quote, reveal, timeline, diagram, hook, outro

  Layout                              Full bleed, split, editorial, collage, comparison

  Element                             Text, keyword, line, shape, icon, card, counter, chart

  Motion                              Pan, push-in, pull-out, stagger, mask reveal, text reveal

  Transition                          Tận dụng cut, crossfade, slide, wipe, zoom hiện có trước

  Overlay                             Gradient, vignette, texture nhẹ
  -----------------------------------------------------------------------------------------------

Không bắt buộc tăng số lượng layout. Ưu tiên khả năng phối hợp các công cụ hiện có trước khi thêm hiệu ứng mới.

## 5. Dynamic Layer Engine

Scene gồm preset nền và các layer tùy chọn: background, media, overlay, graphic, typography, foreground. Subtitle tiếp tục là track riêng, được bảo vệ vùng an toàn. Mỗi layer có ID, z-index, vị trí/kích thước chuẩn hóa, thời gian bắt đầu/kết thúc tương đối scene, motion và tham số. Hỗ trợ enter/hold/exit; tránh cho phép CSS tùy ý từ AI.

Ví dụ hợp đồng dữ liệu schemaVersion 3 (minh họa; plan V2 không có trường `layers` vẫn giữ nguyên):

``` json
{
  "schemaVersion": 3,
  "sceneId": "scene-01",
  "durationMs": 8000,
  "intent": "reflection",
  "layoutId": "fullscreen",
  "layers": [
    {"id":"media-1","type":"image","assetId":"img-01","fit":"cover","x":0.08,"y":0.12,"width":0.84,"height":0.64,"startMs":0,"endMs":8000,"zIndex":0,"motion":{"id":"none","durationMs":0}},
    {"id":"text-1","type":"text","text":"KHÔNG QUAY LẠI","color":"#FFFFFF","fontSize":74,"fontWeight":800,"align":"center","x":0.08,"y":0.7,"width":0.84,"height":0.1,"startMs":2500,"endMs":4500,"zIndex":2,"motion":{"id":"fade","durationMs":300}},
    {"id":"text-2","type":"text","text":"THỜI GIAN","color":"#FFFFFF","fontSize":74,"fontWeight":800,"align":"center","x":0.08,"y":0.7,"width":0.84,"height":0.1,"startMs":4500,"endMs":8000,"zIndex":2,"motion":{"id":"fade","durationMs":300}}
  ],
  "transitionOut":{"type":"crossfade","durationMs":400}
}
```

Dùng discriminated union Zod theo loại layer và motion; giới hạn tọa độ, số layer, thời gian, độ dài text, asset ID và tham số. Giữ VideoPlan V2 và bổ sung phiên bản schema/migration rõ ràng. Plan cũ không có layer vẫn render theo đường cũ; không thay đổi revision gốc.

## 6. SRT-driven Visual Beats

Voice là nguồn thời lượng thực tế; SRT là nguồn timestamp lời thoại do người dùng cung cấp. SRT không chứa âm thanh và thường không có timestamp từng từ. Không tự nhận định karaoke chính xác từng từ nếu thiếu dữ liệu.

-   Parse SRT, kiểm tra timestamp, thứ tự, overlap, độ lệch với voice; báo lỗi hoặc yêu cầu xác nhận thay vì tự sửa âm thầm.
-   Gom cue theo ý nghĩa thành scene; một scene có thể chứa nhiều beat.
-   Beat có thể thay đổi camera, keyword, element, bố cục hoặc media; không nhất thiết là transition.
-   Chuyển thời gian toàn cục sang local scene bằng timeline hiện có; không cộng dồn sai số làm lệch voice.
-   Giữ quy tắc timeline V2: transition tối đa 900 ms và 25% thời lượng của mỗi scene liền kề; compiler từ chối hơn hai scene hoạt động đồng thời. Nếu đổi giới hạn, cập nhật compiler, preview/export và fixture cùng nhau.

### Ví dụ: một ảnh dòng sông, voice 8 giây

  Thời gian   Lời thoại                    Hành động
  ----------- ---------------------------- ---------------------------------
  0--2.5s     Dòng sông không bao giờ      Slow push-in, giữ bố cục thoáng
  2.5--4.5s   quay ngược lại               Reveal keyword và line nhẹ
  4.5--6s     cũng giống như thời gian     Đổi typography, overlay nhẹ
  6--8s       đã trôi qua trong cuộc đời   Giữ nhịp cảm xúc, kết thúc mềm

Không cần tạo thêm ảnh nếu ảnh gốc đủ độ phân giải và crop phù hợp. Không giả lập parallax nhiều lớp nếu không có dữ liệu tách lớp.

## 7. AI Director: lựa chọn theo ngữ nghĩa

AI Director V2 hiện gọi Ollama cục bộ và trả proposal theo schema Zod, sau đó áp dụng vào plan; validate plan và registry compatibility là các bước riêng. V3 có thể giữ Ollama và thêm adapter AI ngoài, nhưng adapter, export context và import/diff chưa tồn tại trong repo.

### Hướng dẫn sáng tạo (không phải mapping cứng)

  Nội dung    Gợi ý dựng
  ----------- ---------------------------------------------------------
  Triết lý    Camera chậm, typography tối giản, khoảng lặng
  Lịch sử     Timeline, bản đồ nếu có dữ liệu, collage, mốc thời gian
  Kiến thức   Diagram, comparison, keyword, animated bullet
  Động lực    Nhịp nhanh hơn, kinetic typography có kiểm soát

AI cần xét ý nghĩa từng đoạn, độ dài voice, mật độ chữ, vùng trống ảnh, continuity và lịch sử layout. Không dùng cùng hiệu ứng chỉ để đạt quota. Không bịa số liệu, bản đồ hoặc hình ảnh tư liệu.

### Prompt hệ thống gợi ý

``` text
Bạn là video director cho video dọc 9:16.
Chỉ sử dụng capability ID và tham số trong registry được cung cấp.
Bám timestamp SRT và thời lượng voice; không thay đổi nội dung lời thoại.
Chọn visual beat theo ý nghĩa, tránh cảnh tĩnh vô tình và lặp bố cục.
Ưu tiên hiệu ứng chi phí thấp. Giữ vùng an toàn phụ đề.
Không thay đổi scene đã khóa. Không bịa asset ID.
Trả JSON đúng schema; không trả code thực thi.
Nếu thiếu media, ghi yêu cầu asset/prompt riêng thay vì tạo ID giả.
```

## 8. External AI Workflow

Đề xuất tùy chọn workflow AI ngoài. Hiện V2 gọi Ollama tại `127.0.0.1:11434`; workflow này chưa được triển khai và không nên được mô tả như khả năng hiện có.

1.  V3 đề xuất export `director-context.json` hoặc prompt Markdown chứa schema version, script, SRT, asset manifest, capability registry và giới hạn render.
2.  Người dùng gửi context cho AI bên ngoài; có thể đính kèm ảnh thu nhỏ nếu cần phân tích bố cục.
3.  Import `director-plan.json`; kiểm tra version, kích thước, schema, ID, timeline và quyền sửa scene.
4.  Hiển thị diff và lỗi có đường dẫn JSON; chỉ apply khi người dùng xác nhận. Tạo revision mới, hỗ trợ undo.

Không export đường dẫn tuyệt đối, token hoặc dữ liệu không cần thiết. Không tự upload media lên dịch vụ bên ngoài. Không cần tích hợp API trả phí trong MVP.

## 9. Quality Control

`checkPlanQuality` kiểm tra timeline, nhịp đọc, mật độ chữ, CTA, asset, subtitle overlap/độ dài, voice và music. Hiện đã có cảnh báo khoảng tĩnh và chuỗi lặp xác định từ plan. Nó chưa đo pixel overflow, safe-zone giao nhau đầy đủ hoặc chi phí render. Tiếp tục tách rõ kiểm tra xác định từ plan và phép đo preview/render:

  -----------------------------------------------------------------------------------------------------------------------------------
  Kiểm tra                            Cách thực hiện
  ----------------------------------- -----------------------------------------------------------------------------------------------
  Cảnh tĩnh                           Đã có: ước lượng khoảng không có sự kiện thị giác khai báo; mặc định cảnh báo trên 4.500 ms; cảnh chủ ý tĩnh cần lý do

  Lặp layout/motion                   Đã có: cảnh báo chuỗi liên tiếp; planner ưu tiên đổi layout/motion khi có lựa chọn phù hợp

  Text overflow                       Đo bố cục ở preview/frame mẫu, không chỉ đếm ký tự

  Subtitle safe zone                  Kiểm tra giao nhau với layer chữ và vùng UI nền tảng cấu hình được

  Timing                              So sánh voice, SRT, scene và transition

  Asset                               ID tồn tại, tỷ lệ crop, độ phân giải

  Performance                         Cảnh báo layer/effect vượt ngân sách
  -----------------------------------------------------------------------------------------------------------------------------------

Ngưỡng hiện tại: cảnh có trên 4,5 giây không có sự kiện thị giác được khai báo sẽ nhận warning, không phải lỗi. Cần điều chỉnh ngưỡng theo phong cách và review thực tế. Kiểm tra tĩnh hiện không phân tích pixel hoặc chuyển động video thực; kiểm tra frame mẫu và đánh giá overflow vẫn là phần việc tiếp theo. Không tự chấm điểm thẩm mỹ như một phép đo khách quan.

## 10. Performance profile cho máy yếu

-   Preview 360×640 hoặc 540×960, export 1080×1920 30fps; giữ tỷ lệ và timing. Kiểm tra parity giữa preview và export.
-   Ưu tiên transform, opacity, SVG đơn giản, gradient, interpolate/spring theo frame. Hạn chế blur lớn, shadow phức tạp, particle và WebGL.
-   Profile Low thử nghiệm: tối đa 6 layer thị giác hoạt động đồng thời (không tính subtitle), hạn chế hiệu ứng chi phí cao, render concurrency 1; so sánh với concurrency 2 trước khi chọn mặc định.
-   Dùng ảnh proxy/thumbnail cho preview nếu cần; giữ asset gốc cho export. Cache bundle và metadata khi đo được lợi ích.
-   Không triển khai render từng scene hoặc GPU pipeline ở MVP vì có thể làm phức tạp transition và audio.

## 11. Bản đồ thay đổi mã nguồn

Các đường dẫn hiện có đã được đối chiếu với cây thư mục workspace. Những thay đổi đã triển khai và các phần đề xuất còn lại được phân biệt trong bảng; `.agents/AGENTS.md` tập trung vào quy trình sản xuất nội dung của kênh, không định nghĩa kiến trúc V2.

  ------------------------------------------------------------------------------------------------------------------------------------
  File/module                                                                    Thay đổi
  ------------------------------------------------------------------------------ -----------------------------------------------------
  `src/v2/core/plan.ts`                                                          H?p ??ng layer/beat m?i, schema version v? migration (?? xu?t)

  `src/v2/core/capabilities.ts`                                                  Mở rộng catalog hiện có; tham số và compatibility

  `src/v2/registry/scenes.ts`                                                    Preset và khả năng tương thích

  `src/v2/core/aiDirector.ts`                                                    Context, structured output, semantic selection

  `src/v2/core/planner.ts`                                                       Fallback xác định, tránh lặp, beat timing

  `src/v2/core/timeline.ts`                                                      Ánh xạ cue/beat/frame, giữ invariants

  `src/v2/composition/VideoStudioComposition.tsx`                                Tích hợp layer renderer và legacy fallback

  `src/v2/core/quality.ts`                                                       Cảnh báo tĩnh, lặp, budget

  `studio.js`, `server.mts`                                                      Beat/layer timeline, static override, contact sheet sau render; import/export AI ngoài vẫn đề xuất

  `renderQueue.mts`                                                              Cấu hình concurrency, benchmark; giữ queue hiện tại

  Mới: `core/visualBeats.ts`, `composition/layers/`                              Beat map và renderer layer đã có; `directorContext.ts` vẫn đề xuất
  ------------------------------------------------------------------------------------------------------------------------------------

Không refactor toàn bộ frontend/server cùng lúc. Tách module khi có nhu cầu cụ thể.

## 12. Roadmap và tiêu chí nghiệm thu

### Phase 0 --- Baseline (P0)

-   [ ] Đọc quy định repo, chạy test hiện tại, lưu baseline render.
-   [ ] Chuẩn bị 3 fixture: triết lý, kiến thức, lịch sử; mỗi fixture có voice, SRT, ảnh và plan.
-   Nghiệm thu: có kết quả test và video mẫu, thời gian render/RAM ghi nhận trên máy thực tế.

### Phase 1 --- Registry (P0)

-   [ ] Audit capability hiện có; bổ sung metadata và schema tham số.
-   [ ] Export catalog cho AI; loại bỏ ID không có renderer.
-   Nghiệm thu: mọi ID quảng bá đều có renderer/test; ID sai bị từ chối; plan cũ vẫn chạy.

### Phase 2 --- Layer Engine (P0)

-   [x] Implement layer image/text/shape/line/overlay và motion cơ bản.
-   [x] Migration, legacy fallback, kiểm tra z-index và safe zone.
-   Nghiệm thu: một ảnh 8 giây có ít nhất hai beat độc lập; preview/export khớp timing; không lỗi plan cũ.

### Phase 3 --- SRT Visual Beats (P0)

-   [x] Parse/validate cue, gom scene theo ý nghĩa, ánh xạ local/global time.
-   [ ] Kiểm tra overlap, rounding và voice duration.
-   Nghiệm thu: beat khớp cue trong sai số tối đa một frame do lượng tử hóa; không cắt mất voice; SRT lỗi được báo rõ.

### Phase 4 --- AI Director + External AI (P0)

-   [ ] Export context, import JSON, validate, diff, apply revision.
-   [ ] AI lựa chọn capability theo nội dung; fallback xác định khi AI lỗi.
-   Nghiệm thu: workflow Ollama hiện tại vẫn chạy; nếu bật adapter ngoài thì export/import/diff được kiểm tra riêng; từ chối ID sai, timing sai và thay đổi scene khóa; ba fixture có lựa chọn phù hợp khi review thủ công.

### Phase 5 --- Quality và Performance (P1)

-   [x] Kiểm tra cảnh tĩnh và chuỗi lặp; overflow pixel và performance budget vẫn còn mở.
-   [ ] Preview nhẹ, benchmark concurrency 1/2 và so sánh baseline.
-   Nghiệm thu: phát hiện fixture cố ý lỗi; render MP4 thành công; báo cáo RAM/thời gian thực tế, không tuyên bố tăng tốc khi chưa đo.

## 13. Kiểm thử và Definition of Done

Các lệnh đã ghi nhận trong V2 (xác minh package.json trước khi chạy):

``` bash
npm run typecheck
npm run test:v2
npm run test:v2:api
npm run test:v2:ai
npm run test:v2:real-media
```

Bộ test hiện có bổ sung schema/migration, beat boundaries, cảnh tĩnh có chủ đích, cảnh báo lặp, planner diversity và contact sheet từ render thực. Vẫn cần kiểm tra thủ công preview/editor và bổ sung test cho import/export JSON của AI ngoài, overflow pixel, cue vượt voice, JSON quá lớn, AI trả capability không tồn tại, render cancel/restart.

Một phase chỉ hoàn thành khi test liên quan pass, không phá V2, có tài liệu thay đổi và có video mẫu nếu tác động renderer. Không tự commit/push nếu chưa được yêu cầu.

## 14. Phạm vi MVP và quyết định còn mở

MVP đề xuất: tạo storyboard/prompt → import media và SRT/VTT → tạo visual plan → validate → preview → render. Export/import context cho AI ngoài là nhánh tích hợp riêng; V2 hiện chưa có luồng này. Ưu tiên vertical slice một scene trước khi mở rộng toàn bộ registry.

Cần xác nhận sau khi benchmark: cấu hình CPU/RAM, giới hạn layer thực tế, độ phân giải preview mặc định, ngưỡng cảnh tĩnh, số lượng capability cần thêm. Chưa cần ước lượng lịch triển khai khi chưa biết nguồn lực.

## 15. Kết luận

Giá trị V3 nằm ở khả năng phối hợp linh hoạt những công cụ dựng có sẵn theo ngữ nghĩa và timestamp lời thoại, không nằm ở việc tạo thêm hàng trăm template. AI là người lập kế hoạch dựng, Remotion là bộ thực thi, người dùng cung cấp nguyên liệu và duyệt kết quả.

**Giới hạn đánh giá:** đã đối chiếu các hợp đồng chính trong `plan.ts`, `timeline.ts`, `subtitles.ts`, `capabilities.ts`, `quality.ts`, `aiDirector.ts`, `registry/scenes.ts`, `studio.js` và `server.mts`. Bốn cải tiến mô tả ở đầu tài liệu đã được cài vào code và có test tương ứng. Đã chạy pass `npm run typecheck`, `npm run test:v2`, `npm run test:v2:api` và `npm run test:v2:real-media`. `npm run test:v2:ai` đã thử hai lần nhưng model Ollama `qwen3.5:4b` trên máy mất hơn giới hạn 300 giây cho request đầu và trả 502; suite AI chưa được xác nhận pass. Benchmark vẫn chưa chạy. Những mục còn mở trong roadmap vẫn là đề xuất.
