import { Routes } from '@angular/router';
import { AddProductComponent } from './add-product/add-product';
import {  SignupComponent } from './sign-up/sign-up';
import { LoginComponent } from './login/login';
import { ProductListComponent } from './product-list/product-list';
import { AddCategory } from './add-category/add-category';
import { AddSubCategory} from './add-sub-category/add-sub-category';
import { ProductMapBtn } from './product-map-btn/product-map-btn'; 
import { CategoryList } from './category-list/category-list'; 
import { NotFound } from './not-found/not-found';
// import { StockDashboard } from './stock-dashboard/stock-dashboard';
import { authGuard } from './auth.guard';

export const routes: Routes = [
    {path:'',component:LoginComponent,pathMatch: 'full'},
    {path:'signUp',component:SignupComponent},
    {path:'Product',component:AddProductComponent, canActivate: [authGuard]},
    {path:'Product/:id',component:AddProductComponent, canActivate: [authGuard]},
    {path:'ProductList',component:ProductListComponent, canActivate: [authGuard]},
    {path:'app-add-category/:id',component:AddCategory, canActivate: [authGuard]},
    {path:'category-list',component:CategoryList, canActivate: [authGuard]},
    {path:'sub-categories/:id',component:AddSubCategory, canActivate: [authGuard]},
    {path:'ProductMapBtn',component:ProductMapBtn, canActivate: [authGuard]},
    {path:'stock',loadComponent:()=>import('./stock-dashboard/stock-dashboard').then(m => m.StockDashboard), canActivate: [authGuard]},
    {path:'reports',loadComponent:()=>import('./stock-dashboard/stock-dashboard').then(m => m.StockDashboard), canActivate: [authGuard]},
    {path:'**', component: NotFound}

];  
