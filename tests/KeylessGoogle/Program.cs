using GTranslate.Translators;
if(Environment.GetEnvironmentVariable("DOCFLOW_LIVE_TRANSLATION_TEST")!="1")throw new InvalidOperationException("Set DOCFLOW_LIVE_TRANSLATION_TEST=1 to send synthetic text to Google");
using var client=new HttpClient{Timeout=TimeSpan.FromSeconds(20)};
var result=await new GoogleTranslator2(client).TranslateAsync("မင်္ဂလာပါ", "th", "my");
if(string.IsNullOrWhiteSpace(result.Translation))throw new InvalidOperationException("Empty translation");
Console.WriteLine("PASS: keyless Google RPC translated synthetic greeting");
