using System.Net;
using System.Net.Mail;
using System.Text;
using NextLevelGaming.Domain.Entities;

namespace NextLevelGaming.Api.Services;

public sealed class EmailNotificationService(IConfiguration configuration, ILogger<EmailNotificationService> logger)
{
    public Task SendWelcomeAsync(UserAccount customer) => SendAsync(
        customer.Email,
        "Welcome to NextLevel Gaming",
        BuildHtmlEmail(
            "Welcome to NextLevel Gaming",
            $"Hi {customer.Name},\n\nWelcome to NextLevel Gaming! Your customer account has been created successfully.\n\nWe look forward to seeing you.\n\nRegards,\nNextLevel Gaming"));

    public Task SendBookingConfirmationAsync(UserAccount customer, Booking booking)
    {
        var subject = "Booking confirmed - NextLevel Gaming";
        var calendar = BuildCalendarLinks(booking);
        var html = BuildBookingConfirmationEmail(customer, booking, calendar);
        var calendarAttachment = BuildCalendarAttachment(booking);
        return SendAsync(customer.Email, subject, html, calendarAttachment);
    }

    private async Task SendAsync(string recipient, string subject, string htmlBody, Attachment? attachment = null)
    {
        var host = configuration["Email:Host"];
        var from = configuration["Email:From"] ?? configuration["Email:Username"];
        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(from))
        {
            logger.LogWarning("Email notification skipped because Email:Host or Email:From is not configured.");
            attachment?.Dispose();
            return;
        }

        try
        {
            using var message = new MailMessage
            {
                From = new MailAddress(from, configuration["Email:DisplayName"] ?? "NextLevel Gaming"),
                Subject = subject,
                Body = htmlBody,
                IsBodyHtml = true
            };
            message.To.Add(recipient);
            if (attachment is not null)
                message.Attachments.Add(attachment);

            using var client = new SmtpClient(host, configuration.GetValue("Email:Port", 587))
            {
                EnableSsl = configuration.GetValue("Email:EnableSsl", true)
            };
            var username = configuration["Email:Username"];
            var password = configuration["Email:Password"];
            if (!string.IsNullOrWhiteSpace(username))
                client.Credentials = new NetworkCredential(username, password);

            await client.SendMailAsync(message);
            logger.LogInformation("Email notification sent to {Recipient} with subject {Subject}.", recipient, subject);
        }
        catch (Exception exception)
        {
            attachment?.Dispose();
            logger.LogError(exception, "Unable to send email notification to {Recipient}.", recipient);
        }
    }

    private static string BuildBookingConfirmationEmail(UserAccount customer, Booking booking, CalendarLinks calendar)
    {
        var name = Html(customer.Name);
        var bookingId = booking.Id.ToString("N")[..8].ToUpperInvariant();
        var date = booking.BookingDate.ToString("dd-MMM-yyyy");
        var time = $"{booking.StartTime:hh\\:mm tt} - {booking.EndTime:hh\\:mm tt} IST";
        var playerTwo = booking.PlayerTwoName ?? "Not applicable";

        return $"""
            <!DOCTYPE html>
            <html lang="en">
            <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>Booking Confirmed - NextLevel Gaming</title></head>
            <body bgcolor="#080817" style="margin:0;background:#080817 !important;background-color:#080817 !important;color:#f7f4ff;font-family:Arial,Helvetica,sans-serif;color-scheme:dark;">
              <div bgcolor="#080817" style="background:#080817 !important;background-color:#080817 !important;padding:24px 10px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#080817" style="max-width:720px;margin:0 auto;border-collapse:collapse;background:#080817 !important;background-color:#080817 !important;">
                  <tr><td style="padding:8px 18px 28px;"><div style="font-size:24px;font-weight:800;letter-spacing:1px;color:#ffffff;">🎮 <span style="color:#c084fc;">NEXTLEVEL</span></div><div style="font-size:10px;letter-spacing:5px;color:#d8b4fe;margin-left:34px;">GAMING</div></td><td align="right" valign="top" style="padding:12px 18px 28px;color:#c4b5fd;font-size:11px;letter-spacing:4px;">PLAY&nbsp;&nbsp;·&nbsp;&nbsp;BOOK&nbsp;&nbsp;·&nbsp;&nbsp;GAME</td></tr>
                  <tr><td colspan="2" bgcolor="#17152f" style="padding:28px 18px 34px;background:linear-gradient(135deg,#17152f 0%,#211044 55%,#351064 100%) !important;background-color:#17152f !important;border-radius:20px 20px 0 0;"><div style="font-size:44px;line-height:1;">✅</div><h1 style="margin:16px 0 8px;font-size:38px;line-height:1.05;color:#ffffff !important;">Booking<br><span style="color:#c084fc !important;">Confirmed!</span></h1><p style="margin:0;color:#d7d1e8 !important;font-size:16px;line-height:1.5;">Hi {name}, your NextLevel Gaming booking has been successfully confirmed.</p></td></tr>
                  <tr><td colspan="2" bgcolor="#17152f" style="padding:0 18px 18px;background:#17152f !important;background-color:#17152f !important;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#17172d" style="border:1px solid #7545a9;border-radius:16px;background:#17172d !important;background-color:#17172d !important;border-collapse:separate;overflow:hidden;"><tr><td colspan="2" bgcolor="#17172d" style="padding:18px 20px;background:#17172d !important;background-color:#17172d !important;border-bottom:1px solid #38334c;"><span style="font-size:20px;">▣</span>&nbsp;&nbsp;<strong style="font-size:18px;color:#ffffff !important;">Booking Details</strong><span style="float:right;padding:7px 12px;border:1px solid #8b5cf6;border-radius:18px;color:#e9d5ff;font-size:12px;">Booking ID: NLG-{bookingId}</span></td></tr>
                    <tr><td style="padding:16px 20px 4px;color:#c084fc;font-size:14px;width:42%;">▣&nbsp;&nbsp; Screen</td><td style="padding:16px 20px 4px;color:#ffffff;">Screen {booking.ScreenNumber}</td></tr>
                    <tr><td style="padding:12px 20px 4px;color:#c084fc;font-size:14px;border-top:1px solid #302d43;">🎮&nbsp;&nbsp; Controllers</td><td style="padding:12px 20px 4px;color:#ffffff;border-top:1px solid #302d43;">{booking.ControllerCount}</td></tr>
                    <tr><td style="padding:12px 20px 4px;color:#c084fc;font-size:14px;border-top:1px solid #302d43;">♙&nbsp;&nbsp; Controller 1 Name</td><td style="padding:12px 20px 4px;color:#ffffff;border-top:1px solid #302d43;">{Html(booking.PlayerOneName)}</td></tr>
                    <tr><td style="padding:12px 20px 4px;color:#c084fc;font-size:14px;border-top:1px solid #302d43;">♙&nbsp;&nbsp; Controller 2 Name</td><td style="padding:12px 20px 4px;color:#ffffff;border-top:1px solid #302d43;">{Html(playerTwo)}</td></tr>
                    <tr><td style="padding:12px 20px 4px;color:#c084fc;font-size:14px;border-top:1px solid #302d43;">▣&nbsp;&nbsp; Date</td><td style="padding:12px 20px 4px;color:#ffffff;border-top:1px solid #302d43;">{date}</td></tr>
                    <tr><td style="padding:12px 20px 4px;color:#c084fc;font-size:14px;border-top:1px solid #302d43;">◷&nbsp;&nbsp; Time</td><td style="padding:12px 20px 4px;color:#ffffff;border-top:1px solid #302d43;">{time}</td></tr>
                    <tr><td style="padding:12px 20px 18px;color:#c084fc;font-size:14px;border-top:1px solid #302d43;">₹&nbsp;&nbsp; Price Paid</td><td style="padding:12px 20px 18px;color:#c084fc;font-weight:800;font-size:18px;border-top:1px solid #302d43;">INR {booking.TotalAmount:0.00}</td></tr></table></td></tr>
                  <tr><td colspan="2" bgcolor="#32145c" style="padding:20px 18px;background:#32145c !important;background-color:#32145c !important;"><div style="color:#ffffff !important;font-size:16px;font-weight:700;margin-bottom:14px;">▣&nbsp;&nbsp; Add to your calendar</div><a href="{calendar.Google}" style="display:inline-block;margin:4px 5px 4px 0;padding:11px 14px;border:1px solid #c084fc;border-radius:22px;color:#ffffff !important;text-decoration:none;font-size:12px;">📅 Google Calendar</a><a href="{calendar.Outlook}" style="display:inline-block;margin:4px 5px;padding:11px 14px;border:1px solid #c084fc;border-radius:22px;color:#ffffff !important;text-decoration:none;font-size:12px;">📅 Outlook</a><span style="display:inline-block;margin:4px 0 4px 5px;padding:11px 14px;border:1px solid #c084fc;border-radius:22px;color:#ffffff !important;font-size:12px;">📎 Apple Calendar (.ics attached)</span></td></tr>
                  <tr><td colspan="2" bgcolor="#080817" style="padding:30px 18px 22px;background:#080817 !important;background-color:#080817 !important;"><p style="margin:0 0 22px;font-size:20px;font-weight:700;color:#ffffff !important;">See you soon! 🎮</p><p style="margin:0;color:#d7d1e8 !important;line-height:1.7;">Regards,<br><strong style="color:#ffffff !important;">NextLevel Gaming</strong></p><div style="height:1px;background:#302d43;margin:26px 0 18px;"></div><p style="margin:0;color:#a8a1bb !important;text-align:center;font-size:12px;">Need help? Reply to this email and our team will get back to you.</p></td></tr>
                </table>
              </div>
            </body>
            </html>
            """;
    }

    private static string BuildHtmlEmail(string subject, string body)
    {
        var safeSubject = Html(subject);
        var safeBody = Html(body).Replace("\r\n\r\n", "</p><p>").Replace("\n\n", "</p><p>").Replace("\r\n", "<br>").Replace("\n", "<br>");
        return $"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>{safeSubject}</title></head><body bgcolor="#080817" style="margin:0;background:#080817 !important;background-color:#080817 !important;color:#f7f4ff;font-family:Arial,Helvetica,sans-serif;color-scheme:dark;"><div style="padding:32px 16px;background:#080817 !important;"><div style="max-width:600px;margin:0 auto;background:#17152f !important;border:1px solid #7545a9;border-radius:18px;overflow:hidden;"><div style="padding:30px;background:linear-gradient(135deg,#17152f,#5b21b6) !important;background-color:#17152f;"><div style="font-size:13px;letter-spacing:2px;color:#d8b4fe;font-weight:bold;">NEXTLEVEL GAMING</div><h1 style="margin:12px 0 0;color:#ffffff !important;font-size:28px;">{safeSubject}</h1></div><div style="padding:30px;font-size:16px;line-height:1.7;background:#17152f !important;background-color:#17152f;"><p style="margin:0;color:#f7f4ff !important;">{safeBody}</p></div><div style="padding:18px 30px;background:#0d0c1c !important;background-color:#0d0c1c;color:#a8a1bb !important;font-size:12px;text-align:center;">Play more. Experience more. Next Level Gaming.</div></div></div></body></html>""";
    }

    private static CalendarLinks BuildCalendarLinks(Booking booking)
    {
        var start = booking.BookingDate.ToDateTime(booking.StartTime);
        var end = booking.BookingDate.ToDateTime(booking.EndTime);
        var title = Uri.EscapeDataString($"NextLevel Gaming - Screen {booking.ScreenNumber}");
        var details = Uri.EscapeDataString($"Booking ID: NLG-{booking.Id.ToString("N")[..8].ToUpperInvariant()}\nControllers: {booking.ControllerCount}\nPrice paid: INR {booking.TotalAmount:0.00}");
        var location = Uri.EscapeDataString("NextLevel Gaming");
        var googleDates = $"{start:yyyyMMdd'T'HHmmss}/{end:yyyyMMdd'T'HHmmss}";
        var outlookStart = Uri.EscapeDataString($"{start:yyyy-MM-ddTHH:mm:ss}+05:30");
        var outlookEnd = Uri.EscapeDataString($"{end:yyyy-MM-ddTHH:mm:ss}+05:30");
        return new CalendarLinks($"https://calendar.google.com/calendar/render?action=TEMPLATE&text={title}&dates={googleDates}&details={details}&location={location}&ctz=Asia%2FKolkata", $"https://outlook.live.com/calendar/0/deeplink/compose?subject={title}&startdt={outlookStart}&enddt={outlookEnd}&body={details}&location={location}");
    }

    private static Attachment BuildCalendarAttachment(Booking booking)
    {
        var start = booking.BookingDate.ToDateTime(booking.StartTime);
        var end = booking.BookingDate.ToDateTime(booking.EndTime);
        var bookingId = $"NLG-{booking.Id.ToString("N")[..8].ToUpperInvariant()}";
        var ics = string.Join("\r\n", new[]
        {
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//NextLevelGaming//Booking//EN",
            "CALSCALE:GREGORIAN",
            "METHOD:PUBLISH",
            "X-WR-TIMEZONE:Asia/Kolkata",
            "BEGIN:VEVENT",
            $"UID:{booking.Id}@nextlevelgaming",
            $"DTSTAMP:{DateTime.UtcNow:yyyyMMdd'T'HHmmss'Z'}",
            $"DTSTART;TZID=Asia/Kolkata:{start:yyyyMMdd'T'HHmmss}",
            $"DTEND;TZID=Asia/Kolkata:{end:yyyyMMdd'T'HHmmss}",
            $"SUMMARY:NextLevel Gaming - Screen {booking.ScreenNumber}",
            $"DESCRIPTION:{bookingId}\\nControllers: {booking.ControllerCount}\\nPrice paid: INR {booking.TotalAmount:0.00}",
            "LOCATION:NextLevel Gaming",
            "STATUS:CONFIRMED",
            "END:VEVENT",
            "END:VCALENDAR"
        });
        var stream = new MemoryStream(Encoding.UTF8.GetBytes(ics));
        return new Attachment(stream, $"{bookingId}-calendar.ics", "text/calendar");
    }

    private static string Html(string value) => WebUtility.HtmlEncode(value);

    private sealed record CalendarLinks(string Google, string Outlook);
}
