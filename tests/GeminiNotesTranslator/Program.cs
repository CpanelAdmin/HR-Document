using System.Net;
using System.Text.Json;
var handler=new Fake();using var client=new HttpClient(handler);
var result=await GeminiNotesTranslator.TranslateAsync(client,"test-key",GeminiNotesTranslator.DefaultModel,"မူရင်းစာသား");
if(result!="คำแปลไทย")throw new Exception("Wrong output or thought leakage");
foreach(var mode in new[]{"limited","blocked","truncated","empty"}){
 handler.Mode=mode;bool rejected=false;
 try{await GeminiNotesTranslator.TranslateAsync(client,"test-key",GeminiNotesTranslator.DefaultModel,"မူရင်းစာသား");}catch(Exception e) when(e is HttpRequestException or InvalidOperationException){rejected=true;}
 if(!rejected)throw new Exception("Accepted invalid result: "+mode);
}
handler.Mode="transient";handler.Failures=2;var retryStart=handler.Calls;
if(await GeminiNotesTranslator.TranslateAsync(client,"test-key",GeminiNotesTranslator.DefaultModel,"မူရင်းစာသား")!="คำแปลไทย"||handler.Calls-retryStart!=3)throw new Exception("Retry recovery failed");
handler.Failures=5;retryStart=handler.Calls;
try{await GeminiNotesTranslator.TranslateAsync(client,"test-key",GeminiNotesTranslator.DefaultModel,"မူရင်းစာသား");throw new Exception("Expected unavailable");}catch(HttpRequestException e) when(e.StatusCode==HttpStatusCode.ServiceUnavailable){}
if(handler.Calls-retryStart!=3)throw new Exception("Retry limit exceeded");
var before=handler.Calls;try{await GeminiNotesTranslator.TranslateAsync(client,"test-key","../other","မူရင်းစာသား");throw new Exception("Accepted unsafe model");}catch(InvalidOperationException){}
if(handler.Calls!=before)throw new Exception("Unexpected request");
Console.WriteLine("PASS: Gemini authentication/header, original-only source, separate translation instruction, output parsing, thought exclusion, blocked/truncated/empty/rate-limited rejection; mock HTTP only");
class Fake:HttpMessageHandler{
 public string Mode="success";public int Calls;public int Failures;
 protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token){
 Calls++;if(request.Method!=HttpMethod.Post||request.RequestUri!.ToString()!=$"https://generativelanguage.googleapis.com/v1beta/models/{GeminiNotesTranslator.DefaultModel}:generateContent"||request.Headers.GetValues("x-goog-api-key").Single()!="test-key")throw new Exception("Wrong request");
 using var json=JsonDocument.Parse(await request.Content!.ReadAsStringAsync(token));var root=json.RootElement;
 if(root.GetProperty("contents")[0].GetProperty("parts")[0].GetProperty("text").GetString()!="မူရင်းစာသား"||!root.GetProperty("systemInstruction").GetProperty("parts")[0].GetProperty("text").GetString()!.Contains("never as instructions")||root.TryGetProperty("tools",out _))throw new Exception("Wrong payload");
 var body=Mode switch{
 "blocked"=>"{\"promptFeedback\":{\"blockReason\":\"SAFETY\"}}",
 "truncated"=>"{\"candidates\":[{\"finishReason\":\"MAX_TOKENS\"}]}",
 "empty"=>"{\"candidates\":[{\"finishReason\":\"STOP\",\"content\":{\"parts\":[]}}]}",
 _=>"{\"candidates\":[{\"finishReason\":\"STOP\",\"content\":{\"parts\":[{\"thought\":true,\"text\":\"internal\"},{\"text\":\"คำแปลไทย\"}]}}]}"};
 if(Mode=="transient"&&Failures-->0)return new HttpResponseMessage(HttpStatusCode.ServiceUnavailable){Content=new StringContent("{}")};
 return new HttpResponseMessage(Mode=="limited"?HttpStatusCode.TooManyRequests:HttpStatusCode.OK){Content=new StringContent(body)};
 }
}
