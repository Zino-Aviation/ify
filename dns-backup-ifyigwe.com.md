# ifyigwe.com DNS backup (before moving to Render)

Taken 2026-12-03, before any change. DNS is hosted by Wix (nameservers ns6.wixdns.net, ns7.wixdns.net).
To go back to the Wix site, restore the A and CNAME records below in Wix > Domains > ifyigwe.com > Manage DNS records.

## A (Host)
| Host | Value | TTL |
|---|---|---|
| ifyigwe.com | 185.230.63.171 | 1 Hour |
| ifyigwe.com | 185.230.63.186 | 1 Hour |
| ifyigwe.com | 185.230.63.107 | 1 Hour |

## CNAME (Aliases)
| Host | Value | TTL |
|---|---|---|
| www.ifyigwe.com | cdn3.wixdns.net | 1 Hour |

## TXT (Text) - not to be changed
| Host | Value | TTL |
|---|---|---|
| ifyigwe.com | v=spf1 include:zohomail.com +a +mx +ip4:157.250.199.66 include:relay.mailbaby.net ~all | 1 Hour |

## SRV
None.

## MX (email, Zoho) - not to be changed
| Host | Points to | Priority | TTL |
|---|---|---|---|
| ifyigwe.com | mx.zoho.com | 10 | 1 Hour |
| ifyigwe.com | mx2.zoho.com | 20 | 1 Hour |
| ifyigwe.com | mx3.zoho.com | 50 | 1 Hour |

## NS (not editable in Wix)
| Host | Value | TTL |
|---|---|---|
| ifyigwe.com | ns6.wixdns.net | 1 Day |
| ifyigwe.com | ns7.wixdns.net | 1 Day |

## Added for Resend (website enquiry email), 2026-12-03
New records only; none existed at these names before. Delete them to undo.
| Type | Host | Value |
|---|---|---|
| TXT | resend._domainkey.ifyigwe.com | p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCaF+pOvJYfwNLZpDJspsq20DCXlnNigzlM/08YA8AJS61RhTY8U8VR2GvgTHuU0SuXy2aHBKmbY3lXByPu72tIeUTEOkAJ3TvqPaFFge45TrQb529kBqQjrJlpSSMi6mrww5SDVAm9wXkBd/fy6sZFQ4s8qmOe8eX466urrx7FZwIDAQAB |
| CNAME | send.ifyigwe.com | send.forge.rmta.net |
| CNAME | rsend.ifyigwe.com | rsend-euw1.forge.rmta.net |
| TXT | _dmarc.ifyigwe.com | v=DMARC1; p=none; |

## New values for Render
| Record | Host | Value |
|---|---|---|
| A | ifyigwe.com | 216.24.57.1 |
| CNAME | www | ify-hj1x.onrender.com |

## Records in place before moving to GitHub Pages (2026-12-22)
(www had since been repointed to another Render service outside this setup.)
| Record | Host | Value |
|---|---|---|
| A | ifyigwe.com | 216.24.57.1 |
| CNAME | www | ify-izy5.onrender.com |

## New values for GitHub Pages
| Record | Host | Value |
|---|---|---|
| A | ifyigwe.com | 185.199.108.153 |
| A | ifyigwe.com | 185.199.109.153 |
| A | ifyigwe.com | 185.199.110.153 |
| A | ifyigwe.com | 185.199.111.153 |
| CNAME | www | zino-aviation.github.io |
