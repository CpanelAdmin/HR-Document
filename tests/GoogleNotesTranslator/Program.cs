using System.Net;
using System.Text.Json;
var fake=new Fake();using var client=new HttpClient(fake);
var result=await GoogleNotesTranslator.TranslateAsync(client,"test-key","မူရင်းစာသား");
if(result!="คำแปล & ทดสอบ"||fake.Calls!=1)throw new Exception("Translation decode failed");
fake.Fail=true;try{await GoogleNotesTranslator.TranslateAsync(client,"test-key","မူရင်းစာသား");throw new Exception("Failure not propagated");}catch(HttpRequestException){}
Console.WriteLine("PASS: Google endpoint, POST authentication, Myanmar-to-Thai plain text, original-only payload, entity decode and upstream failure (mock HTTP, no Google calls)");
class Fake:HttpMessageHandler {
 public int Calls;public bool Fail;
 protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken cancellation){
 Calls++;if(request.Method!=HttpMethod.Post||request.RequestUri!.ToString()!="https://translation.googleapis.com/language/translate/v2"||request.Headers.GetValues("X-Goog-Api-Key").Single()!="test-key")throw new Exception("Request mismatch");
 using var data=JsonDocument.Parse(await request.Content!.ReadAsStringAsync(cancellation));var p=data.RootElement;
 if(p.GetProperty("q").GetString()!="မူရင်းစာသား"||p.GetProperty("source").GetString()!="my"||p.GetProperty("target").GetString()!="th"||p.GetProperty("format").GetString()!="text"||p.EnumerateObject().Count()!=5)throw new Exception("Payload mismatch");
 return new HttpResponseMessage(Fail?HttpStatusCode.TooManyRequests:HttpStatusCode.OK){Content=JsonContent.Create(new{data=new{translations=new[]{new{translatedText="คำแปล &amp; ทดสอบ"}}}})};
 }
}
