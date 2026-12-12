using System.Net;
using System.Text.Json;
public static class GoogleNotesTranslator {
 public static async Task<string> TranslateAsync(HttpClient client,string key,string source,CancellationToken cancellation=default){
 using var request=new HttpRequestMessage(HttpMethod.Post,"https://translation.googleapis.com/language/translate/v2");
 request.Headers.Add("X-Goog-Api-Key",key);
 request.Content=JsonContent.Create(new{q=source,source="my",target="th",format="text",model="nmt"});
 using var response=await client.SendAsync(request,cancellation);response.EnsureSuccessStatusCode();
 using var json=JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellation));
 var translated=WebUtility.HtmlDecode(json.RootElement.GetProperty("data").GetProperty("translations")[0].GetProperty("translatedText").GetString());
 if(string.IsNullOrWhiteSpace(translated))throw new InvalidOperationException("Empty translation");return translated;
 }
}
