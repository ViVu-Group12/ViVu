from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import math

OUT=Path(__file__).resolve().parent.parent/'docs'/'diagrams'
OUT.mkdir(exist_ok=True)
FONT=Path('C:/Windows/Fonts/arial.ttf')
BOLD=Path('C:/Windows/Fonts/arialbd.ttf')

def font(n=28,bold=False): return ImageFont.truetype(str(BOLD if bold else FONT),n)
def canvas(title,w=1500,h=950):
    im=Image.new('RGB',(w,h),'white');d=ImageDraw.Draw(im)
    d.text((48,32),title,font=font(38,True),fill='#17212b')
    return im,d
def wrap(d,s,f,width):
    out=[]
    for line in s.split('\n'):
        words=line.split();cur=''
        for word in words:
            test=(cur+' '+word).strip()
            if d.textlength(test,font=f)>width and cur:out.append(cur);cur=word
            else:cur=test
        out.append(cur)
    return out
def centered(d,box,text,size=28,bold=False):
    x,y,x2,y2=box;f=font(size,bold);ls=wrap(d,text,f,x2-x-24);lh=size+8
    yy=y+(y2-y-len(ls)*lh)/2
    for line in ls:
        d.text((x+(x2-x-d.textlength(line,font=f))/2,yy),line,font=f,fill='#17212b');yy+=lh
def arrow(d,a,b,label='',dashed=False):
    if dashed:
        dist=math.dist(a,b)
        for i in range(0,int(dist),18):
            p=(a[0]+(b[0]-a[0])*i/dist,a[1]+(b[1]-a[1])*i/dist)
            j=min(i+10,dist);q=(a[0]+(b[0]-a[0])*j/dist,a[1]+(b[1]-a[1])*j/dist)
            d.line([p,q],fill='#42515f',width=3)
    else:d.line([a,b],fill='#42515f',width=3)
    ang=math.atan2(b[1]-a[1],b[0]-a[0]);r=15
    d.polygon([b,(b[0]-r*math.cos(ang-.45),b[1]-r*math.sin(ang-.45)),(b[0]-r*math.cos(ang+.45),b[1]-r*math.sin(ang+.45))],fill='#42515f')
    if label:
        f=font(25);cx=(a[0]+b[0])/2;cy=(a[1]+b[1])/2-20;tw=d.textlength(label,font=f)
        d.rectangle((cx-tw/2-5,cy-2,cx+tw/2+5,cy+31),fill='white');d.text((cx-tw/2,cy),label,font=f,fill='#42515f')
def save(im,key): im.save(OUT/(key+'.png'))

def flow(key,title,labels,footer=''):
    im,d=canvas(title,h=880);n=len(labels);cols=3;rows=math.ceil(n/cols);boxes=[]
    for i,label in enumerate(labels):
        row=i//cols;col=i%cols
        if row%2:col=cols-1-col
        x=60+col*490;y=145+row*230;b=(x,y,x+400,y+140);boxes.append(b)
        d.rounded_rectangle(b,12,fill='#f5f7f9',outline='#46535e',width=3);centered(d,b,label,30)
    for i in range(len(boxes)-1):
        a,b=boxes[i:i+2]
        if abs(a[1]-b[1])<5:
            arrow(d,(a[2] if b[0]>a[0] else a[0],(a[1]+a[3])/2),(b[0] if b[0]>a[0] else b[2],(b[1]+b[3])/2))
        else:arrow(d,((a[0]+a[2])/2,a[3]),((b[0]+b[2])/2,b[1]))
    if footer:centered(d,(60,760,1440,850),footer,26)
    save(im,key)

def cards(key,title,nodes,edges,footer=''):
    im,d=canvas(title,h=1060);boxes={}
    for i,(name,fields) in enumerate(nodes):
        col=i%3;row=i//3;x=45+col*500;y=135+row*430;b=(x,y,x+410,y+290);boxes[name]=b
        d.rectangle(b,fill='white',outline='#42515f',width=3)
        d.rectangle((x,y,x+410,y+66),fill='#edf1f4',outline='#42515f',width=2)
        centered(d,(x,y,x+410,y+66),name,30,True)
        yy=y+82
        for text in fields:
            for ln in wrap(d,text,font(26),380):d.text((x+16,yy),ln,font=font(26),fill='#17212b');yy+=34
    for a,b,label in edges:
        aa,bb=boxes[a],boxes[b]
        if aa[1]==bb[1]:
            arrow(d,(aa[2] if bb[0]>aa[0] else aa[0],aa[1]+205),(bb[0] if bb[0]>aa[0] else bb[2],bb[1]+205),label)
        elif aa[0]==bb[0]:arrow(d,(aa[0]+205,aa[3]),(bb[0]+205,bb[1]),label)
    if footer:centered(d,(45,980,1455,1050),footer,25)
    save(im,key)

def usecase(key,title,actors,goals,links):
    im,d=canvas(title,h=1120);d.rounded_rectangle((390,100,1440,1045),15,outline='#42515f',width=3)
    d.text((425,115),'ViVu system',font=font(27,True),fill='#17212b')
    apos=[]
    for i,a in enumerate(actors):
        y=180+i*(650/max(1,len(actors)-1));apos.append((280,y+45))
        d.ellipse((105,y-45,155,y+5),outline='#42515f',width=3);d.line((130,y+5,130,y+75),fill='#42515f',width=3)
        d.line((80,y+35,180,y+35),fill='#42515f',width=3);d.line((130,y+75,90,y+120),fill='#42515f',width=3);d.line((130,y+75,170,y+120),fill='#42515f',width=3)
        centered(d,(30,y+125,330,y+210),a,27,True)
    goalspos=[]
    for i,g in enumerate(goals):
        y=185+i*135;b=(520,y,1320,y+95);goalspos.append((520,y+47))
        d.ellipse(b,fill='#f6f8fa',outline='#42515f',width=3);centered(d,b,g,29)
    for ai,gi in links:d.line([apos[ai],goalspos[gi]],fill='#7b8792',width=2)
    save(im,key)

def sequence(key,title,actors,messages):
    im,d=canvas(title,h=1080);xs=[110+i*(1280/max(1,len(actors)-1)) for i in range(len(actors))]
    for x,a in zip(xs,actors):
        b=(x-95,115,x+95,195);d.rectangle(b,fill='#edf1f4',outline='#42515f',width=2);centered(d,b,a,27,True)
        for y in range(195,1020,24):d.line((x,y,x,y+12),fill='#abb3ba',width=2)
    for i,(a,b,label) in enumerate(messages):
        y=270+i*95
        if a==b:
            d.line((xs[a],y,xs[a]+80,y,xs[a]+80,y+35),fill='#42515f',width=3)
            arrow(d,(xs[a]+80,y+35),(xs[a],y+35));d.text((xs[a]+95,y-12),label,font=font(25),fill='#17212b')
        else:
            arrow(d,(xs[a],y),(xs[b],y),dashed=(i==len(messages)-1))
            f=font(27);tw=d.textlength(label,font=f);d.text(((xs[a]+xs[b]-tw)/2,y-40),label,font=f,fill='#17212b')
    save(im,key)

def ui(key,title,left,right):
    im,d=canvas(title,h=1000)
    for x,(heading,lines) in zip([45,780],[left,right]):
        d.rounded_rectangle((x,130,x+675,930),12,outline='#64717d',width=3)
        d.rectangle((x,130,x+675,210),fill='#edf1f4');d.text((x+24,153),heading,font=font(31,True),fill='#17212b')
        yy=250
        for label,kind in lines:
            if kind=='field':
                d.text((x+25,yy),label,font=font(27),fill='#17212b');d.rectangle((x+25,yy+43,x+645,yy+98),outline='#89949f',width=2);yy+=135
            elif kind=='button':
                d.rounded_rectangle((x+25,yy,x+645,yy+65),8,fill='#edf1f4',outline='#64717d',width=2);centered(d,(x+25,yy,x+645,yy+65),label,27,True);yy+=95
            else:
                for ln in wrap(d,label,font(27),620):d.text((x+25,yy),ln,font=font(27),fill='#17212b');yy+=40
                yy+=20
    save(im,key)

flow('architecture','ViVu component architecture',['React web client','HTTPS reverse proxy','Auth and resource policy','Trips and Membership','Booking / Expenses / Reviews','PostgreSQL transactions'],'Domain modules share one API deployment; policies govern each private resource.')
flow('deployment','Deployment and release pipeline',['Developer pull request','CI build and tests','Reviewed release build','Staging reverse proxy','Web and API containers','PostgreSQL persistent data'],'Backups live outside the database volume; restoration is rehearsed separately.')
usecase('usecase_trip','Use cases for trip planning',['Traveler','Trip Owner','Editor','Viewer'],['UC01 Register and sign in','UC02 Manage own Trip','UC03 Edit day activities','UC08 Invite / accept members','UC09 Record shared expenses','View authorized trip information'],[(0,0),(0,1),(0,3),(1,1),(1,2),(1,3),(1,4),(1,5),(2,2),(2,5),(3,5)])
usecase('usecase_booking','Use cases for services and reservations',['Traveler','Provider'],['Discover published Services','UC04 Publish Service and Slots','UC05 Reserve available places','UC06 Cancel own Booking','UC07 Complete fulfilled Booking','UC10 Write verified Review'],[(0,0),(0,2),(0,3),(0,5),(1,1),(1,4)])
cards('class_trip','Trip and expense domain classes',[
 ('Trip',['id, ownerId, date range','timezone, budget, version']),('TripDay',['id, tripId, date']),('Activity',['id, tripDayId','startAt, endAt, version']),
 ('TripMember',['id, tripId, userId','role, status']),('Expense',['id, tripId, payerMemberId','amount, incurredOn']),('ExpenseShare',['expenseId, memberId','allocated amount'])],
 [('Trip','TripDay','1 to many'),('TripDay','Activity','1 to many'),('Trip','TripMember','1 to many'),('TripMember','Expense','payer'),('Expense','ExpenseShare','1 to many')], 'All financial references remain within one Trip; a member may participate in many shares.')
cards('class_booking','Catalog and reservation domain classes',[
 ('Provider User',['id, system role']),('Service',['providerId, price, status']),('AvailabilitySlot',['serviceId, time range','capacity, reserved, isOpen']),
 ('Traveler User',['id, system role']),('Booking',['travelerId, slotId, quantity','price/time snapshots, status']),('Review',['bookingId unique','rating, content'])],
 [('Provider User','Service','1 to many'),('Service','AvailabilitySlot','1 to many'),('Traveler User','Booking','1 to many'),('Booking','Review','1 to 0..1')], 'Every Booking also references one Slot. Review eligibility requires its owner and COMPLETED status.')
sequence('seq_login','Sequence 1 Sign in',['User','Web','Auth API','Database'],[(0,1,'Enter credentials'),(1,2,'POST login'),(2,3,'Find normalized email'),(3,2,'User and password hash'),(2,3,'Create session if valid'),(2,1,'Session cookie or generic error')])
sequence('seq_booking','Sequence 2 Capacity-safe booking',['Traveler','Booking API','PostgreSQL'],[(0,1,'Checkout with idempotency key'),(1,2,'Claim key and lock Service / Slot'),(1,2,'Recheck publication and capacity'),(1,2,'Insert Booking + increment reserved'),(1,2,'Store result and commit atomically'),(1,0,'CONFIRMED or no-booking error')])
sequence('seq_group','Sequence 3 Collaboration and expenses',['Owner / Member','API','Database'],[(0,1,'Create or accept invitation'),(1,2,'Check email / token / membership'),(1,2,'Consume invite and save member'),(0,1,'Record amount, payer, participants'),(1,2,'Lock Trip and validate members'),(1,2,'Save Expense and exact shares'),(1,0,'Membership / balance response')])
sequence('seq_review','Sequence 4 Fulfillment and review',['Provider','Traveler','API','Database'],[(0,2,'Complete after Slot end'),(2,3,'Verify Provider / state / time'),(2,3,'Save COMPLETED'),(1,2,'Submit rating and content'),(2,3,'Verify owner and completed state'),(2,3,'Insert unique Booking Review'),(2,1,'Review and updated rating')])
flow('erd_overview','ERD overview and domain boundaries',['User / Session','Trip / Member / Invitation','Day / Activity','Expense / ExpenseShare','Service / Slot / Booking','Review / Idempotency'],'Domain groups are shown here; precise entity cardinalities appear in the detailed ERDs.')
cards('erd_trip','ERD 1 Planning and shared expenses',[
 ('Trip',['PK id','FK owner_id']),('TripDay',['PK id; FK trip_id','UNIQUE trip_id, date']),('Activity',['PK id; FK trip_day_id','start_at < end_at']),
 ('TripMember',['PK id; FK trip_id, user_id','UNIQUE trip_id, user_id']),('Expense',['PK id; FK trip_id','FK payer_member_id']),('ExpenseShare',['PK expense_id, member_id','FK expense_id, member_id'])],
 [('Trip','TripDay','1 : N'),('TripDay','Activity','1 : N'),('Trip','TripMember','1 : N'),('TripMember','Expense','1 : N payer'),('Expense','ExpenseShare','1 : N')], 'ExpenseShare.member_id identifies the debtor; sum of all shares equals Expense.amount.')
cards('erd_booking','ERD 2 Catalog and reservations',[
 ('User Provider',['PK id','role = PROVIDER']),('Service',['PK id; FK provider_id','price, publication status']),('AvailabilitySlot',['PK id; FK service_id','capacity, reserved']),
 ('User Traveler',['PK id','role = TRAVELER']),('Booking',['PK id; FK traveler_id, slot_id','quantity, snapshots, status']),('Review',['PK id; FK booking_id','UNIQUE booking_id'])],
 [('User Provider','Service','1 : N'),('Service','AvailabilitySlot','1 : N'),('User Traveler','Booking','1 : N'),('Booking','Review','1 : 0..1')], 'Slot 1 : N Booking. Independent Bookings do not reference or cascade from Trip.')
flow('state_booking','Booking lifecycle',['Simulated checkout succeeds','CONFIRMED','COMPLETED after Slot end','Terminal: no reopening','CANCELLED before Slot start','Release places exactly once'],'CONFIRMED may transition to COMPLETED or CANCELLED only; failure creates no Booking.')
# Redraw lifecycle as a real fork rather than the generic sequential path.
im,d=canvas('Booking lifecycle',h=800)
for b,t in [((50,310,430,450),'Successful simulated checkout'),((560,310,940,450),'CONFIRMED'),((1080,150,1450,290),'COMPLETED'),((1080,490,1450,630),'CANCELLED')]:
    d.rounded_rectangle(b,15,fill='#f5f7f9',outline='#42515f',width=3);centered(d,b,t,31,True)
arrow(d,(430,380),(560,380));arrow(d,(940,340),(1080,220));arrow(d,(940,420),(1080,560))
d.text((1000,95),'Provider, from end',font=font(27),fill='#17212b');d.text((980,675),'Owner, before start',font=font(27),fill='#17212b')
centered(d,(50,690,940,780),'No reopening. Cancellation releases quantity once.',27);save(im,'state_booking')
ui('ui_accounts','UI sketch Accounts',('Sign in',[('Email','field'),('Password','field'),('Sign in','button'),('Generic error for invalid credentials.','text')]),('Register',[('Display name','field'),('Email','field'),('Password','field'),('Traveler / Provider','text'),('Create account','button')]))
ui('ui_trip','UI sketch Trip planning',('My Trips',[('Create Trip','button'),('Da Nang | 3 days | Owner','text'),('Trip title and destination','field'),('Start date / end date','field'),('Open Trip','button')]),('Trip itinerary',[('Day 1   Day 2   Day 3','text'),('09:00-10:00 Museum visit','text'),('09:30-11:00 Breakfast','text'),('Overlap warning: confirm to save','text'),('Add / edit Activity','button'),('Members | Expenses','text')]))
ui('ui_booking','UI sketch Service and reservation',('Discover Services',[('Keyword / destination','field'),('Minimum / maximum price','field'),('Sort: price / rating','text'),('Service | price per person','text'),('View details','button')]),('Simulated checkout',[('Slot date and time','field'),('Quantity','field'),('Total calculated by server','text'),('SIMULATED - no real payment','text'),('Confirm reservation','button')]))
ui('ui_expense','UI sketch Collaboration and expenses',('Trip members',[('Invite email','field'),('Role: Editor / Viewer','text'),('Create invitation link','button'),('Copy / revoke link','text'),('Member | Role | Active status','text')]),('Expenses and balances',[('Budget and total spent','text'),('Amount / payer / participants','field'),('Record expense','button'),('A: +66,666 VND','text'),('B: -33,333 | C: -33,333','text'),('Positive: receivable; negative: payable','text')]))
print('Generated',len(list(OUT.glob('*.png'))),'English diagram assets in',OUT)

